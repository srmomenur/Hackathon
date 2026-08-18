# HP4P AI Concierge — Demo Script & Runbook

## System reference (built 2026-07-18)

| Piece | Where | Status |
|---|---|---|
| Landing page | **LIVE: https://hp4p-concierge-demo.vercel.app** (source `demo/index.html`; redeploy: `npx vercel deploy --prod --yes --token $VERCEL_TOKEN` from `demo/`) | ✅ deployed, mobile responsive |
| Chat backend | n8n workflow **HP4P — AI Concierge Chat** (`59LhwS1sLq4iyhq6`), webhook `/webhook/hp4p-chat`, GPT-4o via credential "OpenAI — HP4P Concierge" | ✅ live & tested end-to-end (price lookup, multi-turn booking, logging) |
| Voice backend | n8n workflow **HP4P — Voice** (`jhmS8vAdQQwVtTM6`): `/webhook/hp4p-voice-token` + `/webhook/hp4p-retell-tool` | ✅ live & tested |
| Retell agent | "Melissa — HeatPumps4Pools", agent `agent_fecbc0e96548e8c5166bb8fcd2`, LLM `llm_dfa85001d3846189e3b80d389665`, voice retell-Willa (British), en-GB | ✅ live |
| Database | Convex `wandering-coyote-358` — kb_chunks (31 incl. koi/indoor/above-ground guides, payments, trade), products (**full 525-item live catalog** w/ full-text search), leads, bookings, conversations | ✅ seeded |
| Catalog sync | `convex-backend/scrape-products.mjs` → pulls all products from the public WooCommerce store API → `npx convex import --table products --replace -y products.jsonl` (re-run any time prices change) | ✅ working |
| Convex dashboard | https://dashboard.convex.dev/d/wandering-coyote-358 | use as "client dashboard preview" |

Secret header for Convex HTTP actions: `x-hp4p-secret` (value in root `e:\N8N\.env` as `HP4P_SECRET`).

## Production-readiness audit — PASSED 2026-07-18 (evening)

Hardening applied in the final pass:
- **Retell tool webhook now token-gated** (`?token=` — value `HP4P_RETELL_TOOL_TOKEN` in root .env); unauthorized POSTs get 403. Convex HTTP actions already secret-gated (401 verified).
- **Voice dispatcher bug fixed:** `get_products` was dropping the search query (sent `{}`) — voice now gets the same ranked results as chat.
- **Search relevance:** kW/distinctive-token priority passes in `searchProducts` (fixes "24kW" queries); KB search indexes titles+category.
- **"£0" POA hazard fixed** — price-on-application items say "POA — ask the team for a quote".
- **Live date/time injected** into both channels (n8n `$now` expression / Retell `current_datetime` dynamic variable) — relative dates ("tomorrow", "Monday") now resolve to real calendar dates instead of hallucinated ones.
- **Booking friction removed** — books immediately once name/phone/service/slot are known; notes optional.
- Both workflows validate with 0 errors; page input capped at 500 chars; `seed:resetDemo` mutation wipes leads/bookings/conversations for a clean demo slate.

Verified end-to-end (final regression): live price+delivery answer · one-shot booking with real date (HP4P-NM9BN) · complaint → hot lead in Convex (save_lead) · WISMO honesty · voice token minting · voice tool dispatcher with auth + query · 403 on unauthenticated tool calls.

### Anti-wrong-info pass (2026-07-18, late)

- **Bait-tested both channels:** unknown brand (Hayward) → honest "we don't stock"; unlisted spec (COP@15°C) → honest + callback; another customer's order → privacy refusal.
- **"Cheapest" hallucination fixed with data, not vibes:** products now carry numeric `price_min`; `get_products` accepts `sort: price_asc` with accessory/consumable exclusion and **"SOLD:" listings filtered out**. Verified: "cheapest heat pump" → Mini £550 ✅; "cheapest pool cleaner" → BWT ES30 £135 ✅.
- **Accuracy guardrails in both prompts:** search results are top matches, never the full catalog — no "cheapest/only/main" claims without the sorted query; never offer SOLD items; never state specs absent from returned data.
- **Price freshness guaranteed structurally:** new workflow **HP4P — Catalog Sync** (`oHHvN1UjjO2XDeQT`) re-scrapes all 525 products from the live WooCommerce store API daily at 04:00 UK and replaces the Convex catalog (verified live: ok/525 in 21s). Manual re-sync: POST `/webhook/hp4p-sync-now-x7k2`. Sync refuses payloads under 300 products so a failed scrape can never wipe the catalog.
- **Voice latency reduced:** Retell LLM switched to high-priority capacity (measured bottleneck: LLM p50 828ms vs TTS 198ms) and agent responsiveness raised to 1.0. Expect noticeably snappier turns; verify feel on the next test call.

**⚠️ OpenAI rate limit (found in E2E 2026-07-19):** the OpenAI org is on a low tier — gpt-4o capped at 30,000 tokens/min. Two simultaneous conversations can hit 429s (customer sees the fallback apology). Mitigated with automatic retries (agent 3×/5s, vision 2×) — but **before the client demo, add credit to platform.openai.com to reach a higher usage tier** (Tier 2 = 450k TPM) so parallel demo users can't stall it.

**Known limits (by design, Phase 2):** no order lookup, no real calendar availability, no error-code manuals, no human chat takeover, no rate limiting on the public chat/token webhooks (n8n + OpenAI spend exposure if abused — acceptable for a demo, add edge rate-limits before real traffic).

## Before the client call (checklist)

1. **Delete test rows** in Convex dashboard → `bookings`: refs `HP4P-AQPUF` ("TEST Smoke"), `HP4P-QMMKN` ("TEST Voice Route"), `HP4P-I25AM` ("James Peterson" — e2e test). Also clear `conversations` rows for sessions starting `e2e-`, `wiring-test`, `cov-test`, `qa-`, `wismo-`.
2. Open `demo/index.html` in a clean browser window (or the Vercel URL) + the Convex dashboard `bookings` table in a second tab.
3. Mic check — the Call button needs mic permission on first use.
4. Optional: send one warm-up chat message so the first client-facing reply is snappy.

## NEW — Memory demo moment (Phase 1.5, built & verified 2026-07-19)

Melissa now has **cross-channel customer memory** (see `PHASE1.5-MEMORY.md`): persistent visitor tracking (no forms), an async gpt-4o-mini analyzer maintaining a "living customer brief" per customer (stage/sentiment/objections/next-best-action — zero added reply latency), brief injected into BOTH channels, and Retell call transcripts ingested back into the profile.

**The killer sequence for the client:** chat as a customer (give name + pool size) → close the tab → reopen → "Hello again, Dave!" → make a voice call → Melissa already knows the pool → hang up → back in chat: "What did I choose on the phone?" → she answers correctly. Verified end-to-end. New Convex table `profiles` shows the briefs live (stage + sentiment per customer — dashboard preview gold).

New workflow: **HP4P — Retell Events** (`BmG8K2ob6cbdeg0o`) — Retell agent webhook → transcript logging + profile update. Reset for demos: `seed:resetDemo` (note: profiles table currently persists — clear `profiles` rows manually in the Convex dashboard, incl. the junk `skip` row and `v-test-dave-001`).

## The 6-minute demo

1. **The page (30s):** "This is your brand — your real prices, your real Google reviews, your real zoo projects. Everything you'll see the assistant say comes from your own verified content."
2. **Instant expertise (90s):** open chat, tap chip *"What size do I need?"* → answer sizing questions (e.g. 10m × 5m outdoor, April–October, with cover) → Melissa recommends per your real sizing guide and always oversizes.
3. **Live data, not scripts (60s):** ask *"How much is the Thermotec Neo and is it in stock?"* → point out the exact £1,095–£3,395 from live product data. Then ask something obscure ("do you deliver to Portugal?") → real delivery table answer.
4b. **Self-service booking changes (new 2026-07-19):** after booking, say "actually, can I move that to Thursday afternoon?" → rescheduled instantly with the reference read back (phone-verified; wrong phone = security refusal). Works on voice too (`manage_booking` tool everywhere).
4. **The money moment (90s):** *"Book me a free sizing consultation"* → give name/phone/slot → confirmation reference appears → **switch tabs: the booking row is sitting in the database, timestamped, with the phone number** — captured even at 9pm on a Sunday.
5. **Voice (90s):** press **Call** → same conversation by voice with a British-accented Melissa — ask a price, watch her check live data mid-call ("Let me just check that for you"). Mention: same agent can answer their real phone line after hours (Phase 2).
6. **Close (30s):** "Every conversation, lead and booking you just saw landed in one live database. Phase 2 gives you a dashboard over exactly that — call transcripts, meetings booked, service requests, hot leads — 24/7, including the evenings and weekends the shop is closed. Today those hours convert to zero."

## Suggested demo questions that show off the KB

- "How much does it cost to run?" → £3.33/day for a 32kW unit
- "Will it work in winter?" → Neo -7°C / Inverter Pro -15°C distinction
- "I have a salt water pool, is that a problem?" → titanium heat exchangers
- "Do I need planning permission?" → normally no
- "Can you heat a koi pond?" → Inverter Pro recommendation
- Trade angle: "I'm a pool installer, do you do trade prices?" → up to 20% tiered discount + lead captured as hot_lead

**Full-catalog flex questions (both channels answer from all 525 products):**
- "Do you sell spare parts for a Garden Pac heat pump?" → £60 unions, knows the discontinued displays
- "What pool chemicals do you sell?" → real Safe Splash SKUs with prices
- "How much is an ice bath?" → Winthera range from £500
- "Do you have second-hand units?" → live second-hand/clearance stock
- "How much is your indoor pool design service?" → £50 inc VAT, refundable against purchase

## Troubleshooting

- **Chat replies with the fallback apology** → check n8n executions for `59LhwS1sLq4iyhq6`; if "Authorization failed", the Anthropic key is missing/wrong.
- **Call button says voice unavailable** → check workflow `jhmS8vAdQQwVtTM6` is active and Retell account has credit.
- **Convex 401s** → `HP4P_SECRET` mismatch between n8n nodes and Convex env (`npx convex env list` in `convex-backend/`).
