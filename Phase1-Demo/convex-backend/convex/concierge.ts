import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Full-text search over the verified knowledge base. Falls back to the whole
// (small) KB when the search finds nothing, so the agent always has real facts
// rather than guessing.
export const searchKB = query({
  args: { query: v.string(), category: v.optional(v.string()) },
  handler: async (ctx, args) => {
    let rows =
      args.query.trim().length > 0
        ? await ctx.db
            .query("kb_chunks")
            .withSearchIndex("search_kb", (q) => {
              const s = q.search("search_text", args.query.toLowerCase());
              return args.category ? s.eq("category", args.category) : s;
            })
            .take(6)
        : [];
    if (rows.length === 0) {
      rows = await ctx.db.query("kb_chunks").collect();
    }
    return rows.map((r) => ({
      category: r.category,
      title: r.title,
      content: r.content,
    }));
  },
});

// Full-text search across the complete 525-product catalog (names, categories,
// descriptions). Without a query it returns the main heat pump ranges so
// "what do you sell" still gets a useful answer.
// Words so common in this catalog they only dilute relevance ("swimming pool
// heat pump 24kw" must rank by "24kw", not by "swimming pool").
const GENERIC = new Set([
  "swimming", "pool", "pools", "heat", "pump", "pumps", "heater", "heaters",
  "for", "the", "a", "an", "of", "with", "and", "or", "my", "your",
]);

export const searchProducts = query({
  args: { query: v.optional(v.string()), sort: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Wildcards / punctuation-only queries ("*", "?") mean "show me products",
    // not a token search — treat as empty so the default listing returns.
    const raw = (args.query ?? "").trim().toLowerCase().replace(/[^a-z0-9\s.]/g, " ").trim();
    // Truthful "cheapest" answers: real numeric sort over in-stock priced items,
    // optionally narrowed by the search terms.
    if (args.sort === "price_asc") {
      const all = await ctx.db.query("products").collect();
      // Keep type words like "heat pump" here — the customer is asking for the
      // cheapest OF that type; only drop filler words.
      const FILLER = new Set(["cheapest", "cheap", "price", "the", "a", "an", "for", "my", "your", "of", "with", "and", "or", "do", "you", "sell", "what", "whats", "is"]);
      const words = raw.split(/[^a-z0-9.]+/).filter((w) => w && !FILLER.has(w));
      // When the customer asks for a whole unit ("pump"/"heater"), accessories
      // and spares must not masquerade as the cheapest unit.
      const wantsUnit = words.includes("pump") || words.includes("pumps") || words.includes("heater") || words.includes("heaters");
      const ACCESSORY = /adaptor|adapter|union|cable|fitting|nipple|clip|hose|spare|board|cover|kit|valve|bypass|thermostat|module|display|feet|slab|coating|screen|lamp|clock|switch|meter|tray|cleaner|spray/;
      const pool = all.filter((r) => {
        if (!r.in_stock || (r.price_min ?? 0) <= 0) return false;
        const hay = (r.name + " " + r.category).toLowerCase();
        if (hay.startsWith("sold")) return false;
        if (!words.every((w) => hay.includes(w))) return false;
        if (wantsUnit && ACCESSORY.test(hay)) return false;
        return true;
      });
      pool.sort((a, b) => (a.price_min ?? 0) - (b.price_min ?? 0));
      return pool.slice(0, 12).map((r) => ({
        name: r.name,
        category: r.category,
        price: r.price,
        details: r.details.slice(0, 260),
        in_stock: r.in_stock,
        url: r.url || '',
      }));
    }
    // Listings whose name starts with "SOLD" are gone — they must never reach
    // the agent at all. Relying on the prompt to skip them proved unsafe: the
    // model offered sold units (with buy links) in a live conversation.
    const isSold = (name: string) => /^\s*sold\b/i.test(name);

    const doSearch = (q: string) =>
      ctx.db
        .query("products")
        .withSearchIndex("search_products", (s) => s.search("search_text", q))
        .take(24);

    let rows: Array<{ _id: unknown; name: string; category: string; price: string; details: string; in_stock: boolean }> = [];
    if (raw.length > 0) {
      const kw = (raw.match(/\d+(?:\.\d+)?\s*k\s*w/g) ?? []).map((t) => t.replace(/\s+/g, ""));
      const distinctive = raw.split(/[^a-z0-9.]+/).filter((w) => w && !GENERIC.has(w));
      const passes = [kw.join(" "), distinctive.join(" "), raw]
        .filter((p, i, a) => p.trim().length > 0 && a.indexOf(p) === i);
      const seen = new Set<string>();
      for (const pass of passes) {
        if (rows.length >= 12) break;
        for (const r of await doSearch(pass)) {
          const id = String(r._id);
          if (!seen.has(id) && !isSold(r.name)) {
            seen.add(id);
            rows.push(r);
            if (rows.length >= 12) break;
          }
        }
      }
    } else {
      rows = (await ctx.db.query("products").take(24)).filter((r) => !isSold(r.name)).slice(0, 12);
    }
    return rows.map((r) => ({
      name: r.name,
      category: r.category,
      price: r.price,
      details: r.details.slice(0, 260),
      in_stock: r.in_stock,
      url: r.url || "",
    }));
  },
});

export const createLead = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    intent: v.string(),
    notes: v.optional(v.string()),
    channel: v.string(),
    hot_lead: v.boolean(),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("leads", { ...args, created_at: Date.now() });
    return { ok: true, lead_id: id };
  },
});

export const createBooking = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    service: v.string(),
    preferred_date: v.string(),
    preferred_time: v.string(),
    notes: v.optional(v.string()),
    channel: v.string(),
  },
  handler: async (ctx, args) => {
    const reference =
      "HP4P-" + Math.random().toString(36).slice(2, 7).toUpperCase();
    await ctx.db.insert("bookings", {
      ...args,
      reference,
      status: "pending_confirmation",
      created_at: Date.now(),
    });
    return { ok: true, reference };
  },
});

// Full catalog replacement, called by the daily n8n sync. Refuses suspiciously
// small payloads so a failed scrape can never wipe the catalog.
export const replaceProducts = mutation({
  args: {
    products: v.array(
      v.object({
        name: v.string(),
        category: v.string(),
        price: v.string(),
        price_min: v.number(),
        details: v.string(),
        in_stock: v.boolean(),
        url: v.optional(v.string()),
        search_text: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    if (args.products.length < 300) {
      throw new Error(`refusing sync: only ${args.products.length} products (scrape likely failed)`);
    }
    for (const row of await ctx.db.query("products").collect()) {
      await ctx.db.delete(row._id);
    }
    for (const p of args.products) {
      await ctx.db.insert("products", p);
    }
    return { ok: true, count: args.products.length };
  },
});

export const logMessage = mutation({
  args: {
    session_id: v.string(),
    channel: v.string(),
    role: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("conversations", { ...args, created_at: Date.now() });
    return { ok: true };
  },
});

// Owner escalation queue: anything Melissa can't handle lands here for the
// dashboard (Phase 2 UI; Convex dashboard shows it today). Never guessed
// answers — a human picks these up.
export const createEscalation = mutation({
  args: {
    visitor_id: v.string(),
    channel: v.string(),
    question: v.string(),
    reason: v.string(),
    customer_name: v.optional(v.string()),
    customer_phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("escalations", { ...args, status: "open", created_at: Date.now() });
    return { ok: true, message: "Escalated to the team — they will pick this up from the dashboard." };
  },
});

export const openEscalations = query({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("escalations")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .order("desc")
      .take(50),
});

// Booking self-service for the agent: lookup / reschedule / cancel.
// Identity rule: the phone number given must match the booking (suffix match
// tolerates +44 vs 0 prefixes). Never reveal or modify without a match.
const phoneDigits = (s: string) => (s || "").replace(/\D/g, "");
const phonesMatch = (a: string, b: string) => {
  const da = phoneDigits(a), db = phoneDigits(b);
  if (da.length < 6 || db.length < 6) return false;
  const ta = da.slice(-9), tb = db.slice(-9);
  return ta === tb;
};

export const manageBooking = mutation({
  args: {
    action: v.string(), // lookup | reschedule | cancel
    phone: v.string(),
    reference: v.optional(v.string()),
    new_date: v.optional(v.string()),
    new_time: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const action = args.action.toLowerCase();
    if (args.reference) {
      const b = await ctx.db
        .query("bookings")
        .withIndex("by_reference", (q) => q.eq("reference", args.reference!.toUpperCase().trim()))
        .unique();
      if (!b) return { ok: false, error: "no booking found with that reference" };
      if (!phonesMatch(b.phone, args.phone))
        return { ok: false, error: "phone number does not match this booking — cannot proceed for security" };
      if (action === "lookup") {
        return { ok: true, booking: { reference: b.reference, name: b.name, service: b.service, preferred_date: b.preferred_date, preferred_time: b.preferred_time, status: b.status } };
      }
      if (action === "cancel") {
        await ctx.db.patch(b._id, { status: "cancelled" });
        return { ok: true, cancelled: b.reference };
      }
      if (action === "reschedule") {
        if (!args.new_date || !args.new_time)
          return { ok: false, error: "new_date and new_time required" };
        await ctx.db.patch(b._id, { preferred_date: args.new_date, preferred_time: args.new_time, status: "rescheduled_pending_confirmation" });
        return { ok: true, booking: { reference: b.reference, service: b.service, preferred_date: args.new_date, preferred_time: args.new_time, status: "rescheduled_pending_confirmation" } };
      }
      return { ok: false, error: "unknown action" };
    }
    // No reference: lookup by phone (active bookings only).
    const all = await ctx.db.query("bookings").collect();
    const mine = all
      .filter((b) => phonesMatch(b.phone, args.phone) && b.status !== "cancelled")
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 5)
      .map((b) => ({ reference: b.reference, service: b.service, preferred_date: b.preferred_date, preferred_time: b.preferred_time, status: b.status }));
    if (mine.length === 0) return { ok: false, error: "no bookings found for that phone number" };
    if (action === "lookup") return { ok: true, bookings: mine };
    return { ok: false, error: "found bookings but need the reference to modify: " + mine.map((m) => m.reference).join(", ") };
  },
});

export const getProfile = query({
  args: { visitor_id: v.string() },
  handler: async (ctx, args) => {
    const p = await ctx.db
      .query("profiles")
      .withIndex("by_visitor", (q) => q.eq("visitor_id", args.visitor_id))
      .unique();
    if (!p) return null;
    return {
      name: p.name,
      phone: p.phone,
      email: p.email,
      stage: p.stage,
      sentiment: p.sentiment,
      brief: p.brief,
      last_channel: p.last_channel,
      updated_at: p.updated_at,
    };
  },
});

export const upsertProfile = mutation({
  args: {
    visitor_id: v.string(),
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    stage: v.optional(v.string()),
    sentiment: v.optional(v.string()),
    brief: v.optional(v.string()),
    last_channel: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { visitor_id, ...fields } = args;
    const clean = Object.fromEntries(
      Object.entries(fields).filter(([, val]) => val !== undefined && val !== "")
    );
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_visitor", (q) => q.eq("visitor_id", visitor_id))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { ...clean, updated_at: Date.now() });
    } else {
      await ctx.db.insert("profiles", { visitor_id, ...clean, updated_at: Date.now() });
    }
    return { ok: true };
  },
});

// Read queries for demo verification now and the Phase 2 dashboard later.
export const recentLeads = query({
  args: {},
  handler: async (ctx) =>
    await ctx.db.query("leads").withIndex("by_created").order("desc").take(20),
});

export const recentBookings = query({
  args: {},
  handler: async (ctx) =>
    await ctx.db.query("bookings").withIndex("by_created").order("desc").take(20),
});

export const sessionTranscript = query({
  args: { session_id: v.string() },
  handler: async (ctx, args) =>
    await ctx.db
      .query("conversations")
      .withIndex("by_session", (q) => q.eq("session_id", args.session_id))
      .collect(),
});

// Queue a message for delivery into a live widget session. Used when a WEB
// voice call resolves a product link — the caller is already sitting in the
// chat widget, so the link goes there instead of by SMS.
export const pushMessage = mutation({
  args: {
    session_id: v.string(),
    message: v.string(),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("pending_messages", {
      session_id: args.session_id,
      message: args.message,
      source: args.source ?? "voice",
      delivered: false,
      created_at: Date.now(),
    });
    return { ok: true };
  },
});

// Drain undelivered messages for one session, marking them delivered so the
// widget renders each exactly once. Called from the browser, so it is keyed
// only by the random, unguessable session_id.
export const pollMessages = mutation({
  args: { session_id: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("pending_messages")
      .withIndex("by_session_delivered", (q) =>
        q.eq("session_id", args.session_id).eq("delivered", false),
      )
      .take(10);
    for (const r of rows) await ctx.db.patch(r._id, { delivered: true });
    return { messages: rows.map((r) => ({ text: r.message, source: r.source })) };
  },
});
