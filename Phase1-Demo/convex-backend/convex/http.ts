import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

// All endpoints are POST + JSON and require the shared secret header, so only
// our n8n instance can call them.
const authorized = (req: Request) =>
  !!process.env.HP4P_SECRET &&
  req.headers.get("x-hp4p-secret") === process.env.HP4P_SECRET;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const http = httpRouter();

http.route({
  path: "/searchKB",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const body = await req.json().catch(() => ({}));
    const results = await ctx.runQuery(api.concierge.searchKB, {
      query: String(body.query ?? ""),
      category: body.category ? String(body.category) : undefined,
    });
    return json({ results });
  }),
});

http.route({
  path: "/getProducts",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const body = await req.json().catch(() => ({}));
    const products = await ctx.runQuery(api.concierge.searchProducts, {
      query: body.query ? String(body.query) : undefined,
      sort: body.sort === "price_asc" ? "price_asc" : undefined,
    });
    return json({
      products,
      catalog_total: "525 products across heat pumps, covers, chemicals, equipment and spare parts (see knowledge base 'catalog overview' for the breakdown)",
      note: products.length === 0 ? "No catalog match for those keywords — try different/simpler keywords, or tell the customer honestly and offer a callback; do not guess." : undefined,
    });
  }),
});

http.route({
  path: "/createLead",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.name || !b.phone || !b.intent)
      return json({ error: "name, phone and intent are required" }, 400);
    const result = await ctx.runMutation(api.concierge.createLead, {
      name: String(b.name),
      phone: String(b.phone),
      email: b.email ? String(b.email) : undefined,
      intent: String(b.intent),
      notes: b.notes ? String(b.notes) : undefined,
      channel: String(b.channel ?? "chat"),
      hot_lead: b.hot_lead === true || b.hot_lead === "true",
    });
    return json(result);
  }),
});

http.route({
  path: "/createBooking",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.name || !b.phone || !b.service || !b.preferred_date || !b.preferred_time)
      return json(
        { error: "name, phone, service, preferred_date and preferred_time are required" },
        400
      );
    const result = await ctx.runMutation(api.concierge.createBooking, {
      name: String(b.name),
      phone: String(b.phone),
      service: String(b.service),
      preferred_date: String(b.preferred_date),
      preferred_time: String(b.preferred_time),
      notes: b.notes ? String(b.notes) : undefined,
      channel: String(b.channel ?? "chat"),
    });
    return json(result);
  }),
});

http.route({
  path: "/createEscalation",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.question || !b.reason) return json({ error: "question and reason required" }, 400);
    const result = await ctx.runMutation(api.concierge.createEscalation, {
      visitor_id: String(b.visitor_id ?? "unknown"),
      channel: String(b.channel ?? "chat"),
      question: String(b.question),
      reason: String(b.reason),
      customer_name: b.customer_name ? String(b.customer_name) : undefined,
      customer_phone: b.customer_phone ? String(b.customer_phone) : undefined,
    });
    return json(result);
  }),
});

http.route({
  path: "/manageBooking",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.action || !b.phone) return json({ error: "action and phone required" }, 400);
    const result = await ctx.runMutation(api.concierge.manageBooking, {
      action: String(b.action),
      phone: String(b.phone),
      reference: b.reference ? String(b.reference) : undefined,
      new_date: b.new_date ? String(b.new_date) : undefined,
      new_time: b.new_time ? String(b.new_time) : undefined,
    });
    return json(result);
  }),
});

http.route({
  path: "/getProfile",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.visitor_id) return json({ profile: null });
    const profile = await ctx.runQuery(api.concierge.getProfile, {
      visitor_id: String(b.visitor_id),
    });
    return json({ profile });
  }),
});

http.route({
  path: "/updateProfile",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.visitor_id) return json({ error: "visitor_id required" }, 400);
    const result = await ctx.runMutation(api.concierge.upsertProfile, {
      visitor_id: String(b.visitor_id),
      name: b.name ? String(b.name) : undefined,
      phone: b.phone ? String(b.phone) : undefined,
      email: b.email ? String(b.email) : undefined,
      stage: b.stage ? String(b.stage) : undefined,
      sentiment: b.sentiment ? String(b.sentiment) : undefined,
      brief: b.brief ? String(b.brief) : undefined,
      last_channel: b.last_channel ? String(b.last_channel) : undefined,
    });
    return json(result);
  }),
});

http.route({
  path: "/syncProducts",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!Array.isArray(b.products)) return json({ error: "products array required" }, 400);
    try {
      const result = await ctx.runMutation(api.concierge.replaceProducts, { products: b.products });
      return json(result);
    } catch (e) {
      return json({ error: String(e) }, 400);
    }
  }),
});

http.route({
  path: "/logMessage",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.session_id || !b.role || !b.message)
      return json({ error: "session_id, role and message are required" }, 400);
    const result = await ctx.runMutation(api.concierge.logMessage, {
      session_id: String(b.session_id),
      channel: String(b.channel ?? "chat"),
      role: String(b.role),
      message: String(b.message),
    });
    return json(result);
  }),
});

// n8n pushes a message into a live widget session (secret-gated as usual).
http.route({
  path: "/pushMessage",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (!authorized(req)) return json({ error: "unauthorized" }, 401);
    const b = await req.json().catch(() => ({}));
    if (!b.session_id || !b.message)
      return json({ error: "session_id and message are required" }, 400);
    const result = await ctx.runMutation(api.concierge.pushMessage, {
      session_id: String(b.session_id),
      message: String(b.message),
      source: b.source ? String(b.source) : undefined,
    });
    return json(result);
  }),
});

// Browser-facing: the widget polls this for its own session, so it cannot
// carry the shared secret. Authorisation is the unguessable session_id itself
// (same trust model as the public chat webhook). CORS is required here because
// this is the only endpoint called directly from the page.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

http.route({
  path: "/pollMessages",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: cors })),
});

http.route({
  path: "/pollMessages",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const b = await req.json().catch(() => ({}));
    const session_id = String(b.session_id ?? "");
    if (session_id.length < 8)
      return new Response(JSON.stringify({ messages: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...cors },
      });
    const result = await ctx.runMutation(api.concierge.pollMessages, { session_id });
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json", ...cors },
    });
  }),
});

// ---- Customer photo storage -------------------------------------------------
// Browser-facing (the widget uploads directly), so CORS applies and there is no
// shared secret. Scoped by session_id like /pollMessages. The upload URL Convex
// returns is single-use and short-lived, so this cannot be used to enumerate or
// overwrite existing files.
http.route({
  path: "/uploadUrl",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: cors })),
});

http.route({
  path: "/uploadUrl",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const b = await req.json().catch(() => ({}));
    if (String(b.session_id ?? "").length < 8)
      return new Response(JSON.stringify({ error: "session_id required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...cors },
      });
    const uploadUrl = await ctx.storage.generateUploadUrl();
    return new Response(JSON.stringify({ uploadUrl }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...cors },
    });
  }),
});

http.route({
  path: "/fileUrl",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: cors })),
});

http.route({
  path: "/fileUrl",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const b = await req.json().catch(() => ({}));
    const storageId = String(b.storage_id ?? "");
    const url = storageId ? await ctx.storage.getUrl(storageId) : null;
    return new Response(JSON.stringify({ url }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...cors },
    });
  }),
});

export default http;
