// Pulls the full HeatPumps4Pools catalog from the public WooCommerce store API
// and writes products.jsonl (Convex import format) + catalog-overview.json.
// Run: node scrape-products.mjs

const BASE = "https://heatpumps4pools.com/wp-json/wc/store/v1/products";
const HEADERS = { "User-Agent": "Mozilla/5.0 (catalog sync)" };

const stripHtml = (s) =>
  (s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const money = (minor, unit) => {
  const v = Number(minor) / 10 ** unit;
  const s = v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return "£" + s.replace(/\.00$/, "");
};

const POA = "POA — ask the team for a quote";

function formatPrice(p) {
  if (!p) return POA;
  const u = p.currency_minor_unit ?? 2;
  if (p.price_range && p.price_range.min_amount !== p.price_range.max_amount) {
    if (Number(p.price_range.max_amount) === 0) return POA;
    return `${money(p.price_range.min_amount, u)} – ${money(p.price_range.max_amount, u)}`;
  }
  if (!p.price || Number(p.price) === 0) return POA;
  const cur = money(p.price, u);
  if (p.sale_price && p.regular_price && p.sale_price !== p.regular_price) {
    return `${cur} (was ${money(p.regular_price, u)}, on sale)`;
  }
  return cur;
}

const all = [];
for (let page = 1; page <= 30; page++) {
  const res = await fetch(`${BASE}?per_page=100&page=${page}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`page ${page}: HTTP ${res.status}`);
  const items = await res.json();
  if (!items.length) break;
  all.push(...items);
  console.error(`page ${page}: ${items.length} products (total ${all.length})`);
  if (items.length < 100) break;
}

const rows = [];
const catCount = new Map();
for (const p of all) {
  const cats = (p.categories || []).map((c) => stripHtml(c.name));
  for (const c of cats) catCount.set(c, (catCount.get(c) || 0) + 1);
  const category = cats.join(" / ") || "Uncategorised";
  const desc = stripHtml(p.short_description) || stripHtml(p.description).slice(0, 350);
  const details = [desc, p.sku ? `SKU: ${p.sku}` : ""].filter(Boolean).join(" | ").slice(0, 500);
  const price = formatPrice(p.prices);
  const u = p.prices?.currency_minor_unit ?? 2;
  const minRaw = p.prices?.price_range ? p.prices.price_range.min_amount : p.prices?.price;
  const price_min = minRaw && Number(minRaw) > 0 ? Number(minRaw) / 10 ** u : 0;
  const row = {
    name: stripHtml(p.name),
    category,
    price,
    price_min,
    details,
    in_stock: p.is_in_stock !== false,
    url: p.permalink || "",
  };
  row.search_text = `${row.name} ${category} ${details}`.toLowerCase();
  rows.push(row);
}

const fs = await import("node:fs");
fs.writeFileSync("products.jsonl", rows.map((r) => JSON.stringify(r)).join("\n"));
fs.writeFileSync(
  "catalog-overview.json",
  JSON.stringify(
    {
      total: rows.length,
      inStock: rows.filter((r) => r.in_stock).length,
      categories: [...catCount.entries()].sort((a, b) => b[1] - a[1]),
    },
    null,
    2
  )
);
console.error(`DONE: ${rows.length} products -> products.jsonl`);
