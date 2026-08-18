import "dotenv/config";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { db } from "./supabase.js";

// Reuses the proven WooCommerce scraper and retains its minimum-row guard. Schedule this command at
// 04:00 UK time using the host cron/platform scheduler, replacing n8n's timer.
const backend = new URL("../../convex-backend/", import.meta.url).pathname;
execFileSync("node", ["scrape-products.mjs"], { stdio: "inherit", cwd: backend });
const rows = readFileSync(`${backend}/products.jsonl`, "utf8").trim().split("\n").map((line) => {
  const p = JSON.parse(line);
  return { ...p, external_key: p.url || p.name.toLowerCase() };
});
if (rows.length < 300) throw new Error(`Refusing sync: only ${rows.length} products`);
const { error: removeError } = await db.from("products").delete().neq("external_key", "");
if (removeError) throw new Error(removeError.message);
for (let offset = 0; offset < rows.length; offset += 100) {
  const { error } = await db.from("products").upsert(rows.slice(offset, offset + 100), { onConflict: "external_key" });
  if (error) throw new Error(error.message);
}
console.log(`Synced ${rows.length} products to Supabase.`);
