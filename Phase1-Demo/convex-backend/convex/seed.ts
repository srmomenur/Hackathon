import { internalMutation } from "./_generated/server";
import { KB_CHUNKS } from "./seedData";

// Idempotent for kb_chunks only. The products table is loaded from the live
// WooCommerce scrape instead: node scrape-products.mjs, then
//   npx convex import --table products --replace products.jsonl
// Run this with: npx convex run seed:seedAll
export const seedAll = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const row of await ctx.db.query("kb_chunks").collect()) {
      await ctx.db.delete(row._id);
    }
    for (const chunk of KB_CHUNKS) {
      await ctx.db.insert("kb_chunks", {
        ...chunk,
        search_text: `${chunk.category} ${chunk.title} ${chunk.content}`.toLowerCase(),
      });
    }
    return { kb_chunks: KB_CHUNKS.length };
  },
});

// Wipes ALL operational data — leads, bookings, conversations, profiles,
// escalations and queued pushes. kb_chunks and products are untouched.
// Profiles are included deliberately: a clean slate means the "she remembers
// you" moment is built live during the demo rather than polluted by testing.
// Run before a client demo:  npx convex run seed:resetDemo
export const resetDemo = internalMutation({
  args: {},
  handler: async (ctx) => {
    const wipe = async (table: "leads" | "bookings" | "conversations" | "profiles" | "escalations" | "pending_messages") => {
      let n = 0;
      for (const r of await ctx.db.query(table).collect()) {
        await ctx.db.delete(r._id);
        n++;
      }
      return n;
    };
    return {
      deleted: {
        leads: await wipe("leads"),
        bookings: await wipe("bookings"),
        conversations: await wipe("conversations"),
        profiles: await wipe("profiles"),
        escalations: await wipe("escalations"),
        pending_messages: await wipe("pending_messages"),
      },
    };
  },
});
