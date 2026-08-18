# HeatPumps4Pools — AI Concierge, Phase 1 Client Demo

**Goal:** a demo impressive enough to close the upsell. A premium landing page built with their *real* business data, carrying a Speedy-iRepair-style dual widget (chat + voice) in the corner, answered by one shared AI brain—every answer grounded in verified content fetched by live tool calls, never guessed.

**Parent plan:** [../01-AI-Concierge-Widget-Plan.md](../01-AI-Concierge-Widget-Plan.md)
**Status:** ✅ BUILT & LIVE 2026-07-18 (approved & executed). Both channels tested end-to-end — chat runs GPT-4o (credential "OpenAI — HP4P Concierge"), voice runs Retell agent "Melissa". See `DEMO-SCRIPT.md` for IDs, URLs and the run-through.
**Knowledge scraped:** 2026-07-18 → `knowledge-base/*.md` (source of truth for seeding Supabase).

> **Automation migration (in progress):** the n8n-specific endpoints now have a
> code-based replacement in [`automation-server/`](automation-server/). It uses
> TypeScript, OpenAI tool calling, Retell's API and Supabase PostgreSQL/Storage.
> Deployment variables, endpoint mapping and a safe cutover checklist are in
> [`N8N-TO-CODE-MIGRATION.md`](N8N-TO-CODE-MIGRATION.md). The old n8n workflows
> remain the currently deployed service until that checklist is completed.
>
> **Current target architecture:** `demo widget → automation-server (TypeScript) →
> OpenAI / Retell / Supabase PostgreSQL + Storage`. Historical n8n/Convex
> references below describe the original build and are superseded by the
> migration guide.

---

## 1. Phase split

| | Scope | When |
|---|---|---|
| **Phase 1 (this build)** | Premium demo landing page + chat widget + Retell voice widget + n8n agent backend + **Convex database** (scraped knowledge, products, leads, bookings, conversation logs) | Now — client demo |
| **Phase 2 (after client signs)** | **Client dashboard (Next.js + Convex realtime): live view of every conversation, call transcripts, meetings booked, service requests, hot leads** — reads the *same* Convex tables Phase 1 is already writing, so demo data carries straight over. Plus: WooCommerce live price/stock bridge, HubSpot logging, real phone number takeover, photo model-ID, human handoff, full booking system | Post-demo |

### Storage decision (confirmed by Rafiul): Convex
- Deployment: `dev:wandering-coyote-358` — `CONVEX_DEPLOY_KEY` in root `e:\N8N\.env` (added 2026-07-18).
- All knowledge + operational data lives in Convex tables; the chat and voice agents get every fact via live tool calls into Convex.
- Convex is also what makes Phase 2 shine: the dashboard becomes realtime Convex queries over data the demo is already generating — zero migration.
- ~~n8n Data Tables~~ (5 tables created prematurely on 2026-07-18) → **to be deleted** during build step 1 cleanup.

---

## 2. Architecture (Phase 1)

```
Landing page (demo/index.html — premium, real HP4P branding)
│
├── Chat widget (custom JS, bottom-right, Speedy iRepair pattern)
│      └─ POST → n8n Webhook /webhook/hp4p-chat
│              └─ AI Agent (Claude via Anthropic credential on n8n)
│                   ├─ tool: search_knowledge  ─┐
│                   ├─ tool: get_products      ─┤   HTTP tool calls
│                   ├─ tool: save_lead         ─┼─▶ CONVEX (wandering-coyote-358)
│                   ├─ tool: book_appointment  ─┤   HTTP actions (.convex.site)
│                   └─ conversation logging    ─┘
│
└── Voice widget ("Call" button — Retell web call)
       └─ Retell agent "Melissa @ HeatPumps4Pools"
            ├─ web-call token minted by n8n /webhook/hp4p-voice-token
            └─ custom functions → n8n /webhook/hp4p-retell-tool → SAME Convex endpoints
```

**Convex backend** (`convex-backend/` — TypeScript project deployed to wandering-coyote-358):

| Table | Purpose | Seeded from |
|---|---|---|
| `kb_chunks` | ~25 chunks of verified site content (category, title, content) | `knowledge-base/*.md` |
| `products` | 13 real products w/ prices, details, stock flag | `knowledge-base/products-pricing.md` |
| `leads` | name, phone, email, intent, notes, channel, hot_lead | written live by agent |
| `bookings` | reference, name, phone, service, date/time, notes, channel | written live by agent |
| `conversations` | session_id, channel, role, message, timestamp | written live by n8n |

Convex functions: `searchKB` (keyword + category match over kb_chunks), `getProducts`, `createLead`, `createBooking`, `logMessage` — each exposed as an HTTP action under `https://wandering-coyote-358.convex.site/...`, protected by a shared-secret header so only n8n can call them. One brain, two channels, one database — and the demo closer: open the Convex dashboard live and show the booking row appear the moment the widget confirms it.

## 3. Deliverables & file map

| Deliverable | Location |
|---|---|
| Knowledge base source (scraped, human-readable) | `knowledge-base/*.md` |
| Convex backend: schema, functions, HTTP actions, seed script | `convex-backend/` |
| Premium landing page + widget (single self-contained file) | `demo/index.html` — opens locally; deployable to Vercel for a shareable client link |
| n8n workflow: **HP4P — AI Concierge Chat** | webhook → Claude agent + Convex HTTP tools → respond + log |
| n8n workflow: **HP4P — Voice (Retell tools + web-call token)** | `/hp4p-voice-token` + `/hp4p-retell-tool` dispatcher |
| Retell voice agent "Melissa" | created via Retell API (`RETELL_API_KEY` in root .env); config exported to `retell/agent-config.json` |
| Demo script for the client call | `DEMO-SCRIPT.md` |
| Customer question research & coverage map (chat + voice) | `CUSTOMER-QUESTIONS.md` |
| 620-question bank from deep site audit (38 sections, per-tool mapping) | `QUESTION-BANK.md` |
| Phase 2 roadmap — 23 confirmed advanced-automation ideas (order lifecycle, service plans, competitor monitoring, win-back…) | `PHASE2-ROADMAP.md` |
| Channel enhancement backlog — 30 ideas for chat/voice (A1–A18 + B1–B12; memory system ✅ built, see `PHASE1.5-MEMORY.md`) | `ENHANCEMENTS.md` |

## 4. Landing page spec (premium, real info only)

- **Look:** deep-navy / pool-aqua palette, glassmorphism cards, hero: "Make The Most Of Summer. Enjoy Perfect Pool Temperatures", real trust bar (4.7★ Google · 78 reviews · Free UK Delivery on all heat pumps · Price Match Promise · est. 2011 · awards 2016–2024).
- **Sections:** hero → trust bar → product ranges (real prices: Neo Inverter £1,095–£3,395, Mini 5kW £550 sale, Apex promo) → services (free sizing, installation, indoor pool design, servicing & repairs, trade accounts) → "trusted by" (ZSL London Zoo, Bristol Zoo, Chester Zoo projects) → real named reviews → contact (real address, phones, Mon–Fri 9–5) → footer.
- **Widget:** floating bubble bottom-right → panel: header "HeatPumps4Pools — Melissa" + **Call** button (Retell web call). Typing indicator, tool-status line ("Checking live product data…"), quick-reply chips, booking-confirmed moment, after-hours badge. Mobile responsive.

## 5. Agent design (one persona, both channels)

- **Persona "Melissa":** warm UK English, expert but plain-spoken, concise.
- **Never-guess rule:** every price/spec/policy answer must come from a Convex tool call; on tool failure → honest admission + callback capture. (The trust proposition — parent plan §6.)
- **Sizing flow:** collect volume, above/in-ground, indoor/outdoor, season, target temp, cover → recommend per sizing rules (always oversize) → offer free sizing consultation booking.
- **Booking flow:** service type (install survey / tech support / indoor-pool design), name, phone, preferred slot → `createBooking` → confirm with reference (HP4P-XXXXX).
- **Lead capture:** buying intent or callback request → `createLead` (hot_lead=true for buying intent). After-hours framing: "the team opens Mon–Fri 9–5 — I'll have them call you first thing."

## 6. Build order (execute only after approval)

1. **Cleanup:** delete the 5 prematurely-created n8n data tables (`hp4p_kb`, `hp4p_products`, `hp4p_leads`, `hp4p_bookings`, `hp4p_conversations`). Keep the two credentials (Anthropic placeholder `s6SWaMSnyZDdnuij`, Retell `nrhNkBmMPTaH3mVz`) — both are needed regardless.
2. **Convex backend:** scaffold `convex-backend/`, schema + functions + HTTP actions, deploy to `wandering-coyote-358` with the deploy key, seed `kb_chunks` + `products` from the knowledge-base files, smoke-test endpoints with curl.
3. **n8n chat workflow:** webhook → Claude agent (HTTP Request tools → Convex) → respond + `logMessage`. Test with curl against real questions (price, sizing, booking, after-hours).
4. **Landing page + widget** wired to the chat webhook.
5. **Retell agent** ("Melissa" voice twin) + n8n voice workflow (web-call token + tool dispatcher → Convex); Call button live on the page.
6. **DEMO-SCRIPT.md** + end-to-end rehearsal; optional Vercel deploy for a shareable link.

## 6b. Live WooCommerce connect — recommended plan (agreed 2026-07-18, execute later)

**Problem:** chat + voice currently know only in-stock yes/no. The public Store API (`/wp-json/wc/store/v1/`) exposes no quantities; exact `stock_quantity`, per-variation stock and backorder state require the authenticated WooCommerce REST API (`/wp-json/wc/v3/` — verified 401 without keys).

**Blocker / client ask:** read-only API keys, generated by the client in ~2 minutes, no plugin needed: WP Admin → WooCommerce → Settings → Advanced → REST API → Add key → Permissions: **Read** → send Consumer Key + Secret. Store in root `e:\N8N\.env` + an n8n httpBasicAuth-style credential (Woo keys go key=user, secret=password over HTTPS).

**Build steps once keys arrive (hybrid architecture — Convex stays the fast search layer, live API is the source of truth at the critical moment):**
1. **`check_live_stock` tool** (both channels): agent finds the product via Convex search as today, then calls `wc/v3/products?search=` / by ID at answer time → real quantities per variation ("7 in stock, 3 of the 12kW"). Never answer stock-critical questions from cache again.
2. **WooCommerce webhooks → n8n → Convex upsert:** WP Admin → WooCommerce → Settings → Advanced → Webhooks: `product.updated` (+ `product.created`/`product.deleted`) → new n8n webhook → upsert the single product in Convex within seconds of any price/stock change. Daily 04:00 full sync (`oHHvN1UjjO2XDeQT`) stays as the safety net.
3. **Order lookup (WISMO killer):** same keys open `/wc/v3/orders` → new tool `check_order_status(order_no, postcode-or-email verification)` → turns the #1 designed-fallback (see QUESTION-BANK §33) into a real answer. Verify identity before revealing anything (ask for the order number AND the postcode/email on the order).

**Alternatives considered and rejected:** faster polling (still no quantities without keys; clumsy vs webhooks), direct MySQL (fragile/risky on a client production site), WordPress plugin (nothing gained — the widget stays a one-line JS embed).

## 7. Environment facts (verified 2026-07-18)

- n8n: `https://n8n.srv1836598.hstgr.cloud` — healthy; nearly-fresh instance (1 archived test workflow)
- Convex: `CONVEX_DEPLOY_KEY` for `dev:wandering-coyote-358` in root `e:\N8N\.env`
- Retell: `RETELL_API_KEY` in root `e:\N8N\.env`
- **Missing (only blocker): an Anthropic API key** — no LLM key anywhere in `e:\N8N` and none on the n8n instance. Placeholder credential "Anthropic — HP4P Concierge (PASTE REAL KEY)" is ready; paste the real key into it (n8n → Credentials) or add `ANTHROPIC_API_KEY` to root `.env` and I'll update the credential via API.

## 8. Demo-day flow (full script in DEMO-SCRIPT.md once built)

1. Open the landing page: "your brand, your real products, your real reviews."
2. Chat: "what size heat pump for a 10m × 5m pool used April–October?" → correct sizing + consultation offer.
3. Ask a price → it quotes the real £ from the live Convex data, not a canned script.
4. Book a survey → flip to the Convex dashboard → the booking row is *there*, timestamped.
5. Press **Call** → the same Melissa, by voice.
6. Close: "Phase 2 is your live dashboard over exactly this data — every conversation, booking and hot lead, captured 24/7 including the evenings and weekends you're currently closed."
