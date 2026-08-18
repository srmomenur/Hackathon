import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// ---------------------------------------------------------------------------
// Owner dashboard — read-only console over data the concierge already writes.
//
// These functions are PUBLIC (no shared secret) so the dashboard page can
// subscribe to them directly over Convex's websocket and get live updates. That
// is deliberate for the client demo, whose database holds only reset/demo data.
//
// ⚠️ Before real customer data lands in this deployment, these must be gated —
// they expose names, phone numbers, emails and full transcripts (UK GDPR). See
// ADVANCED-FEATURES-SPEC.md → "Data protection note".
// ---------------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;

// Bucket a set of timestamps into counts for the last 7 days (oldest first).
function spark(times: number[], now: number): number[] {
  const buckets = new Array(7).fill(0);
  for (const t of times) {
    const daysAgo = Math.floor((now - t) / DAY);
    if (daysAgo >= 0 && daysAgo < 7) buckets[6 - daysAgo]++;
  }
  return buckets;
}

// Pull the useful fields out of the profile brief (a JSON string written by the
// Analyze Exchange step). Never throw — a malformed brief just yields blanks.
function parseBrief(brief?: string) {
  if (!brief) return {};
  try {
    const b = JSON.parse(brief);
    return {
      summary: typeof b.summary === "string" ? b.summary : "",
      pool: typeof b.pool === "string" ? b.pool : "",
      next_best_action:
        typeof b.next_best_action === "string" ? b.next_best_action : "",
      interests: Array.isArray(b.interests) ? b.interests.slice(0, 6) : [],
      objections: Array.isArray(b.objections) ? b.objections.slice(0, 6) : [],
      quotes_given: Array.isArray(b.quotes_given) ? b.quotes_given.slice(0, 6) : [],
    };
  } catch {
    return {};
  }
}

// Everything the console needs, in one reactive query. Re-runs automatically
// whenever any table it reads changes — that is what makes the dashboard live.
export const data = query({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    const [leads, bookings, escalations, profiles, conversations] =
      await Promise.all([
        ctx.db.query("leads").collect(),
        ctx.db.query("bookings").collect(),
        ctx.db.query("escalations").collect(),
        ctx.db.query("profiles").collect(),
        ctx.db.query("conversations").collect(),
      ]);

    // Index leads/bookings by phone so a customer card can show whether that
    // person also became a lead or booked. Leads carry no visitor_id, so phone
    // is the only join key we have.
    const leadPhones = new Map<string, boolean>(); // phone -> hot?
    for (const l of leads) {
      if (!l.phone) continue;
      leadPhones.set(l.phone, (leadPhones.get(l.phone) || false) || l.hot_lead);
    }
    const bookingPhones = new Set(bookings.map((b) => b.phone).filter(Boolean));

    const customers = profiles
      .map((p) => {
        const b = parseBrief(p.brief);
        return {
          visitor_id: p.visitor_id,
          name: p.name || "",
          phone: p.phone || "",
          email: p.email || "",
          stage: p.stage || "browsing",
          sentiment: p.sentiment || "neutral",
          last_channel: p.last_channel || "chat",
          updated_at: p.updated_at,
          summary: b.summary || "",
          pool: b.pool || "",
          next_best_action: b.next_best_action || "",
          interests: b.interests || [],
          objections: b.objections || [],
          quotes_given: b.quotes_given || [],
          is_lead: p.phone ? leadPhones.has(p.phone) : false,
          is_hot: p.phone ? leadPhones.get(p.phone) === true : false,
          has_booking: p.phone ? bookingPhones.has(p.phone) : false,
        };
      })
      .sort((a, b) => b.updated_at - a.updated_at);

    // Live feed: most recent messages across every session, newest first.
    // No by_created index on conversations, so we sort in memory — fine at demo
    // volumes; add an index before production.
    const nameBySession = new Map(
      profiles.map((p) => [p.visitor_id, p.name || ""])
    );
    const feed = conversations
      .slice()
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 40)
      .map((c) => ({
        session_id: c.session_id,
        name: nameBySession.get(c.session_id) || "",
        channel: c.channel,
        role: c.role,
        message: c.message.length > 240 ? c.message.slice(0, 240) + "…" : c.message,
        created_at: c.created_at,
      }));

    const openEscalations = escalations
      .filter((e) => e.status !== "handled")
      .sort((a, b) => b.created_at - a.created_at)
      .map((e) => ({
        id: e._id,
        visitor_id: e.visitor_id,
        channel: e.channel,
        question: e.question,
        reason: e.reason,
        customer_name: e.customer_name || "",
        customer_phone: e.customer_phone || "",
        created_at: e.created_at,
      }));

    const recentBookings = bookings
      .slice()
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 20)
      .map((b) => ({
        reference: b.reference,
        name: b.name,
        phone: b.phone,
        service: b.service,
        preferred_date: b.preferred_date,
        preferred_time: b.preferred_time,
        status: b.status,
        channel: b.channel,
        created_at: b.created_at,
      }));

    return {
      now,
      stats: {
        leads_24h: leads.filter((l) => now - l.created_at < DAY).length,
        hot_leads: leads.filter((l) => l.hot_lead).length,
        bookings: bookings.length,
        open_escalations: openEscalations.length,
        live_customers: profiles.filter((p) => now - p.updated_at < DAY).length,
      },
      spark: {
        leads: spark(leads.map((l) => l.created_at), now),
        bookings: spark(bookings.map((b) => b.created_at), now),
        conversations: spark(conversations.map((c) => c.created_at), now),
      },
      channel_split: {
        chat: conversations.filter((c) => c.channel === "chat").length,
        voice: conversations.filter((c) => c.channel === "voice").length,
      },
      customers,
      feed,
      escalations: openEscalations,
      bookings: recentBookings,
    };
  },
});

// Full transcript for one session, loaded when the owner opens a customer.
export const transcript = query({
  args: { session_id: v.string() },
  handler: async (ctx, { session_id }) => {
    const rows = await ctx.db
      .query("conversations")
      .withIndex("by_session", (q) => q.eq("session_id", session_id))
      .collect();
    return rows
      .sort((a, b) => a.created_at - b.created_at)
      .map((c) => ({
        role: c.role,
        channel: c.channel,
        message: c.message,
        created_at: c.created_at,
      }));
  },
});

// Owner clears an escalation from the queue.
export const markHandled = mutation({
  args: { id: v.id("escalations") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { status: "handled" });
    return { ok: true };
  },
});

// Owner sends a message that lands directly in the customer's live chat —
// reuses the same pending_messages delivery pipe as send_product_link, so it
// only actually reaches the customer if their widget is open and polling.
// Also logged to `conversations` (prefixed, so it's visibly a human reply
// when the owner reviews the transcript later) and, if this reply is
// resolving an escalation, marks it handled in the same call.
export const replyToCustomer = mutation({
  args: {
    session_id: v.string(),
    message: v.string(),
    escalation_id: v.optional(v.id("escalations")),
  },
  handler: async (ctx, { session_id, message, escalation_id }) => {
    const trimmed = message.trim();
    if (!trimmed) throw new Error("Message is empty");
    const now = Date.now();
    await ctx.db.insert("pending_messages", {
      session_id,
      message: trimmed,
      source: "owner",
      delivered: false,
      created_at: now,
    });
    await ctx.db.insert("conversations", {
      session_id,
      channel: "chat",
      role: "assistant",
      message: "🧑‍💼 HP4P Team: " + trimmed,
      created_at: now,
    });
    if (escalation_id) await ctx.db.patch(escalation_id, { status: "handled" });
    return { ok: true };
  },
});
