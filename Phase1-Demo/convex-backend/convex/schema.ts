import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  kb_chunks: defineTable({
    category: v.string(),
    title: v.string(),
    content: v.string(),
    search_text: v.optional(v.string()),
  }).searchIndex("search_kb", {
    searchField: "search_text",
    filterFields: ["category"],
  }),

  products: defineTable({
    name: v.string(),
    category: v.string(),
    price: v.string(),
    price_min: v.optional(v.number()),
    details: v.string(),
    in_stock: v.boolean(),
    url: v.optional(v.string()),
    search_text: v.optional(v.string()),
  }).searchIndex("search_products", {
    searchField: "search_text",
  }),

  leads: defineTable({
    name: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    intent: v.string(),
    notes: v.optional(v.string()),
    channel: v.string(),
    hot_lead: v.boolean(),
    created_at: v.number(),
  }).index("by_created", ["created_at"]),

  bookings: defineTable({
    reference: v.string(),
    name: v.string(),
    phone: v.string(),
    service: v.string(),
    preferred_date: v.string(),
    preferred_time: v.string(),
    notes: v.optional(v.string()),
    channel: v.string(),
    status: v.string(),
    created_at: v.number(),
  })
    .index("by_created", ["created_at"])
    .index("by_reference", ["reference"])
    .index("by_phone", ["phone"]),

  escalations: defineTable({
    visitor_id: v.string(),
    channel: v.string(),
    question: v.string(),
    reason: v.string(),
    customer_name: v.optional(v.string()),
    customer_phone: v.optional(v.string()),
    status: v.string(), // open | handled
    created_at: v.number(),
  }).index("by_status", ["status", "created_at"]),

  profiles: defineTable({
    visitor_id: v.string(),
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    stage: v.optional(v.string()),
    sentiment: v.optional(v.string()),
    brief: v.optional(v.string()),
    last_channel: v.optional(v.string()),
    updated_at: v.number(),
  })
    .index("by_visitor", ["visitor_id"])
    .index("by_phone", ["phone"])
    .index("by_email", ["email"]),

  conversations: defineTable({
    session_id: v.string(),
    channel: v.string(),
    role: v.string(),
    message: v.string(),
    created_at: v.number(),
  }).index("by_session", ["session_id"]),

  // Messages pushed INTO a live widget session from another channel — e.g. a
  // product link resolved during a web voice call. The widget polls
  // /pollMessages for its session and renders anything undelivered.
  pending_messages: defineTable({
    session_id: v.string(),
    message: v.string(),
    source: v.string(), // voice | system
    delivered: v.boolean(),
    created_at: v.number(),
  }).index("by_session_delivered", ["session_id", "delivered"]),
});
