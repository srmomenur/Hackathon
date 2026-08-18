# HP4P AI Concierge — Advanced Capabilities

**What this document is:** a complete, verified inventory of every advanced feature built
into the HeatPumps4Pools AI Concierge — the things that separate this from a normal
"n8n + chatbot" automation. Written from a direct read of the live system on 2026-08-06
(the four production n8n workflows, the Convex backend, the agent's real system prompt, and
the widget code) — not from memory. If a feature is listed here, it exists in the running
system and this doc points at exactly where.

**Use it for:** onboarding, sales/technical calls, scoping the next client, and making sure
nothing gets missed when we rebuild this pattern for someone else.

---

## The one-paragraph version

Most "AI chatbot" builds are a single webhook → LLM → reply. This is a **two-channel
(chat + voice) AI concierge that shares one brain, one database, and one memory**, where
**every fact the AI states is fetched live from a verified database** (never guessed),
where **the customer is remembered across refreshes, sessions, and even across channels**
(a phone call updates what the website chat knows), where **the AI reads photos** of a
customer's equipment, where **a voice call can push a clickable link into the website chat
in real time**, and where **the business owner can silently take over any live
conversation from a dashboard**. The memory analysis runs *after* each reply, so all that
intelligence adds **zero latency** for the customer.

---

## System map

```
                          ┌─────────────────────── ONE SHARED BRAIN ───────────────────────┐
   Website visitor        │                                                                  │
        │                 │   Persona "Melissa"  ·  same rules, tools & knowledge both ways  │
        ├── CHAT widget ───┤                                                                  │
        │   (text + photo) │   Tools (live calls, never guessed):                             │
        │                  │     search_knowledge · get_products · save_lead                  │
        └── VOICE widget ──┤     book_appointment · manage_booking · escalate_to_owner        │
            (Retell call)  │                                                                  │
                          └──────────────────────────────┬───────────────────────────────────┘
                                                          │
                                        ┌─────────────────▼──────────────────┐
                                        │      CONVEX  (one database)         │
                                        │  knowledge · 525 products · leads   │
                                        │  bookings · conversations · PROFILES│  ← shared memory
                                        │  escalations · pending_messages     │
                                        └─────────────────┬──────────────────┘
                                                          │  live subscriptions
                                                ┌─────────▼──────────┐
                                                │   OWNER CONSOLE    │  live pipeline, transcripts,
                                                │   (dashboard)      │  escalations, and live takeover
                                                └────────────────────┘
```

**The n8n workflows behind it (all live):**

| Workflow | ID | Role |
|---|---|---|
| HP4P — AI Concierge Chat | `59LhwS1sLq4iyhq6` | The chat brain (24 nodes) |
| HP4P — Voice (Retell tools + web-call token) | `jhmS8vAdQQwVtTM6` | The voice brain + cross-channel bridge (22 nodes) |
| HP4P — Retell Events (call transcript → memory) | `BmG8K2ob6cbdeg0o` | Voice call → shared memory (7 nodes) |
| HP4P — Catalog Sync (daily 04:00) | `oHHvN1UjjO2XDeQT` | Keeps 525 products' prices/stock fresh (5 nodes) |

Backend: Convex deployment `wandering-coyote-358` — `convex-backend/convex/{concierge,dashboard,http,schema}.ts`.

---

# The advanced features

Grouped by theme. Each one notes **what it does**, **where it lives**, and **why a normal
automation developer doesn't build it**.

---

## A. Memory & intelligence — the system *remembers and understands*

### A1. Cross-session, cross-channel persistent memory
**What:** every visitor gets a `visitor_id` stored in the browser's `localStorage` (not a
cookie, not a session) so they're recognised across page refreshes, tab closes, and days
later. Their identity and history live in a Convex `profiles` row. Melissa greets returning
customers by name, never re-asks their pool size or phone number, and picks up where they
left off.
**Where:** `demo/index.html` (localStorage visitor_id) · `profiles` table · `Load Profile`
node → brief injected into the system prompt's `## CUSTOMER BRIEF` section.
**Why it's rare:** most chatbots are stateless — every page load is a stranger. Building
durable identity with no login form, and threading it into the prompt, is a deliberate
architecture, not a node you drag in.

### A2. One memory shared across chat AND voice
**What:** the exact same profile is read and written by both channels. A customer can chat
on the website about a Neo 12kW, then phone in, and Melissa-on-the-phone already knows about
the Neo 12kW. After the call, what was said on the phone updates what the website chat knows.
**Where:** chat writes via `Analyze Exchange` → `Update Profile`; voice writes via the
**Retell Events** workflow (`call_analyzed` → `Analyze Call` → `Update Profile`) — both
target the same `profiles` row keyed by `visitor_id`.
**Why it's rare:** chat and voice are usually two disconnected products from two vendors.
Unifying them onto one profile store is the hard part almost nobody does.

### A3. "Analyze-then-respond" — intelligence at **zero customer latency**
**What:** after every exchange, a second LLM (`gpt-4o-mini`, JSON mode) reads the previous
brief + the new exchange and produces an updated structured brief. Crucially this runs
**after the reply has already been sent to the customer** — so the customer waits 0ms for it.
**Where:** chat workflow order is `Respond to Chat → Log User → Log Reply → Analyze Exchange
→ Update Profile`. The analysis is downstream of the response node on purpose.
**Why it's rare:** the obvious (naive) build analyses *before* replying and makes the
customer wait. Moving it after the response — "fire-and-forget enrichment" — is a senior
design decision.

### A4. A structured "living customer brief," not just chat history
**What:** the brief isn't a transcript — it's a maintained JSON object:
`{name, phone, email, stage, sentiment, pool, interests[], objections[], quotes_given[],
facts_established[], next_best_action, summary}`. Stage is one of
browsing/researching/comparing/ready_to_buy/support/post_sale; sentiment is
positive/neutral/hesitant/frustrated. Each turn it's *merged* — arrays capped at 6, stale
info dropped, identity fields (name/phone/email/pool) always carried forward, **nothing
invented**.
**Where:** the `Analyze Exchange` node's prompt (chat workflow) and the identical `Analyze
Call` prompt (events workflow).
**Why it's rare:** this is what powers the pipeline stages, sentiment dots, objection
tracking and "next best action" on the dashboard. Turning a raw conversation into a
structured, mergeable state object is real prompt/data engineering.

### A5. Two-tier memory (working memory + long-term memory)
**What:** short-term = an 8-message rolling buffer (`Session Memory`, contextWindowLength 8)
so Melissa follows the immediate back-and-forth; long-term = the persistent brief injected
into the system prompt. Two different mechanisms doing two different jobs.
**Where:** `Session Memory` (langchain buffer) for the turn-by-turn; `## CUSTOMER BRIEF`
prompt injection for the durable memory.
**Why it's rare:** most builds have one or the other. Running both, deliberately scoped, is
uncommon.

---

## B. Grounding & anti-hallucination — the system *doesn't lie*

This is the single most important theme and the hardest to get right. Everything here exists
to guarantee the AI never invents a price, spec, stock level, or policy.

### B1. The "Never Guess" golden rule + live retrieval (RAG)
**What:** every factual answer — price, spec, stock, delivery, warranty, sizing, hours — MUST
come from a live tool call into the verified database. If the answer isn't there, the AI is
forbidden to invent one; it escalates to a human instead.
**Where:** the `## GOLDEN RULE — NEVER GUESS` block in the system prompt; tools
`search_knowledge` (full-text search over the verified KB) and `get_products` (full-text
search over 525 real products), both hitting Convex.
**Why it's rare:** default chatbots answer from the model's training data and confidently
hallucinate prices. Wiring hard retrieval and a prompt that refuses to answer without it is
the whole trust proposition.

### B2. Human escalation queue instead of a guess
**What:** when Melissa genuinely can't answer (out of scope, repeated tool failure, unresolved
complaint), she calls `escalate_to_owner` — the question lands on the owner's dashboard with
the reason and the customer's contact attached — and tells the customer "I've sent this
straight to our team." No fabricated answer, ever.
**Where:** `escalate_to_owner` tool → Convex `createEscalation` → `escalations` table →
dashboard "Needs attention" panel.
**Why it's rare:** most bots either guess or dead-end with "I can't help." A structured
graceful handoff that captures the lead is a product feature.

### B3. Sold-out & accessory filtering at the DATA layer (learned the hard way)
**What:** listings marked "SOLD" are filtered out inside the Convex query **before the AI ever
sees them** — because relying on the prompt to skip them failed in a live conversation (the
model offered a sold unit with a buy link). Same for "cheapest" questions: accessories/spares
are excluded so a £5 adaptor never masquerades as the cheapest heat pump.
**Where:** `searchProducts` in `concierge.ts` — `isSold()` filter, `ACCESSORY` regex,
`wantsUnit` logic.
**Why it's rare:** it takes a real production incident to learn that prompt rules aren't
enforcement. Moving the guarantee into code is a senior correction most never make.

### B4. Truthful "cheapest" via real numeric sorting
**What:** "what's your cheapest heat pump?" triggers a genuine numeric sort over in-stock,
priced items (`sort: price_asc`), narrowed by the product type asked for — not the LLM's
guess at what's cheap.
**Where:** `searchProducts` `price_asc` branch (`concierge.ts`).
**Why it's rare:** LLMs are notoriously bad at "cheapest/most/least." Backing superlatives
with actual sorted data is a deliberate correctness move.

### B5. kW-aware product search
**What:** the product search extracts kW tokens ("12kw") and ranks by them, and strips words
so generic in this catalog they only add noise ("swimming", "pool", "heat", "pump"). So "12kw
inverter pool heat pump" ranks on **12kw + inverter**, not on "pool."
**Where:** `searchProducts` — `GENERIC` set + kW regex passes (`concierge.ts`).
**Why it's rare:** naive full-text search returns the wrong unit size. Domain-tuned tokenisation
is bespoke work.

### B6. Catalog-wipe safety guard
**What:** the daily catalog sync refuses to apply a payload with fewer than 300 products — so
a failed scrape can never silently blank the entire catalog and leave the AI with nothing to sell.
**Where:** `replaceProducts` (`concierge.ts`) — `if (products.length < 300) throw`.
**Why it's rare:** it anticipates a failure mode (partial scrape) that most builds discover
only after it wipes production.

### B7. Anti-fabrication rules baked into behaviour
**What:** explicit prompt guardrails the model must follow: never carry a spec number from one
product to another; never state a COP/dimension not in the returned data; never invent
exclusions ("we don't cover Scotland"), and — critically — **never guess what an error code
means** (E01/E03/HP/LP mean different things per brand; a wrong guess sends someone down the
wrong repair path).
**Where:** `## PRODUCT ANSWER ACCURACY` and `## ORDERS, RETURNS & TROUBLESHOOTING` blocks in
the system prompt.
**Why it's rare:** these rules exist because each was a real failure caught in audit
(fabricated COP, invented Scotland exclusion, invented error-code diagnosis). That's
battle-tested prompt engineering, not a template.

---

## C. Multi-modal — the system *sees*

### C1. Photo understanding (vision) for equipment ID & fault triage
**What:** a customer can snap a photo of their heat pump's silver data-plate, an error display,
or a mystery part. GPT-4o vision extracts brand/model/serial/specs *exactly as printed* (or
reads the error code, or describes the part) and — this is the clever bit — **ends every
analysis with `LIKELY SEARCH TERMS`**, keyword phrases that feed straight into the catalog
search so Melissa can present matching products or spares.
**Where:** `Has Image` (IF) → `Analyze Image` (GPT-4o vision, temp 0, "never guess model
numbers") → `Compose With Vision` merges the analysis into the message → agent.
**Why it's rare:** almost no SMB chatbot accepts images at all, let alone chains vision output
into a product search with a "search-first, never quote a different product's price" rule.

### C2. Direct-to-storage image upload with single-use signed URLs
**What:** the browser uploads the photo straight to Convex file storage via a short-lived,
single-use upload URL — scoped by session_id, no shared secret exposed to the browser.
**Where:** `/uploadUrl` and `/fileUrl` HTTP actions (`http.ts`).
**Why it's rare:** most would base64 the image through the webhook (slow, size-limited) or
skip images entirely. Proper signed-URL upload is production infrastructure.

---

## D. Cross-channel bridges — the genuinely uncommon stuff

### D1. Live **voice → chat** link push
**What:** during a *web* voice call, when the caller wants a product link, Melissa doesn't read
a URL aloud (useless). The system resolves the best-matching product and **pushes the clickable
link straight into the open chat widget in real time**, where it appears as a message while
they're still on the call. If it's a phone call instead of a web call, it falls back to SMS.
**Where:** voice workflow: `Resolve Product Link → Pick Best Product → Is Web Call?` →
(web) `Push Link To Chat` (Convex `pushMessage`) → widget polls `pollMessages` and renders it;
(phone) `Send SMS`.
**Why it's rare:** this requires the voice channel and the chat channel to know they're the same
session and to have a live message-delivery pipe between them. This is genuinely advanced
integration most agencies can't build.

### D2. Owner live-takeover of any conversation
**What:** from the dashboard, the owner can type into any live customer chat and their message
lands in the customer's widget in real time, labelled "🧑‍💼 HP4P Team" so it's honestly a human,
not the AI. Replying to an escalation resolves it in the same action.
**Where:** dashboard `replyToCustomer` (`dashboard.ts`) → `pending_messages` (same delivery
pipe as D1) → widget renders a distinct "team" bubble; also logged to the transcript.
**Why it's rare:** it turns a chatbot into a real human-in-the-loop support console. The
delivery mechanism is reused from D1 — one well-designed pipe, two features.

### D3. The message-delivery pipe (`pending_messages`)
**What:** the underlying mechanism for D1 and D2 — a queue of undelivered messages per session
that the widget drains by polling, marking each delivered exactly once so nothing double-renders.
**Where:** `pending_messages` table, `pushMessage`/`pollMessages` (`concierge.ts`), widget
poll loop in `demo/index.html`.
**Why it's rare:** it's a small piece of real messaging infrastructure (exactly-once delivery)
that unlocks every "push something into a live session" feature.

---

## E. Reliability & engineering — the system *holds up*

### E1. LLM fallback model
**What:** the agent has a primary model (GPT-4o) and a **fallback mini model** wired as a second
language-model input, plus automatic retry (up to 3 tries, 5s apart). If the primary errors or
rate-limits, the agent still answers.
**Where:** `Melissa` agent node — `needsFallback: true`, `OpenAI Model` + `Fallback Mini Model`;
`retryOnFail`, `maxTries: 3`.
**Why it's rare:** most builds have a single model and simply fail when OpenAI hiccups.

### E2. Deterministic output post-processing (code, not hope)
**What:** the model *intermittently* ignores the "plain text only, no markdown, no filler
closings" rules no matter how firmly the prompt states them — so a code node enforces it after
the fact: strips markdown, converts `[text](url)` to a bare clickable URL, and removes banned
closing phrases ("feel free to ask", "let me know if…") **line by line** (an earlier
whole-reply version accidentally deleted entire product lists).
**Where:** `Clean Reply` code node (chat workflow).
**Why it's rare:** recognising that a prompt is not a guarantee, and backstopping it in code —
with the bug history to prove the subtlety — is senior work.

### E3. Catalog prefetch + exact-name hint injection
**What:** the agent only searches products when it *suspects* a product is named. But a customer
might type a product name mid-booking ("Summer Pools, I need this") where that suspicion never
fires. So **every message is pre-searched** and any exact full-name catalog match is injected
into the agent's context ("the customer typed these product names exactly — use them, quote the
price, include the URL"). Matching is strict full-name containment only — an earlier looser
version matched "for all" inside a product name and injected wrong products, which is worse than
missing one.
**Where:** `Prefetch Catalog` → `Build Hint` code node (chat workflow).
**Why it's rare:** it's a targeted fix for a real recall gap, tuned by a real false-positive bug.
Precision-over-recall reasoning is not template behaviour.

### E4. Timezone-aware date & hours reasoning
**What:** the prompt is given the current Europe/London date-time every run, so "tomorrow" or
"upcoming Monday" resolves to a real `YYYY-MM-DD` for bookings, and Melissa knows whether the
office (Mon–Fri 9–5) is open *right now* — answering after-hours enquiries with "the team will
confirm first thing" instead of pretending they're open.
**Where:** `## CURRENT DATE & TIME` prompt block using `$now.setZone('Europe/London')`.
**Why it's rare:** most bots have no reliable clock and book "Monday" without knowing which
Monday.

### E5. Booking self-service with identity verification
**What:** customers can look up, reschedule, or cancel a booking through the AI — but only after a
**phone-number match** (suffix match that tolerates +44 vs 0 prefixes). It never reveals or
modifies a booking without that match; on mismatch it hands to the team.
**Where:** `manageBooking` (`concierge.ts`) — `phonesMatch()` verification.
**Why it's rare:** self-service booking management with an actual security check is a full
mini-feature; most stop at "we'll call you back."

### E6. Layered authentication model
**What:** three trust tiers, deliberately chosen: (1) all n8n→Convex endpoints require a
shared-secret header; (2) browser-facing endpoints (`pollMessages`, `uploadUrl`) can't carry a
secret, so they're authorised by the unguessable random `session_id` itself; (3) the Retell tool
and events webhooks are token-gated.
**Where:** `authorized()` in `http.ts`; `Check Tool Token`/`Check Token` IF nodes in the voice
and events workflows.
**Why it's rare:** matching the auth mechanism to each caller's constraints (rather than one
blanket key, or nothing) is thoughtful security design.

---

## F. Behaviour & conversation design — the system *acts like a good employee*

### F1. "Answer first, collect second" — overrides everything
**What:** if a customer asks a question mid-booking ("actually how much is the Neo?"), Melissa
answers it *before* continuing to collect booking details — and never sends a reply whose only
content is a request for their name/phone when their message contained a question. She also never
repeats the same request twice in a row.
**Where:** `## ANSWER FIRST, COLLECT SECOND — UNIVERSAL RULE` block.
**Why it's rare:** naive booking flows are rigid state machines that ignore questions until the
form is done — the #1 reason chatbots feel robotic.

### F2. Honest-AI disclosure, done right
**What:** if asked directly "are you a bot?", Melissa answers honestly in one line and moves on —
never claims to be human, never denies being an assistant — but doesn't volunteer it unprompted
or repeat it.
**Where:** `## STYLE` block.
**Why it's rare:** most builds either pretend to be human (a legal/trust risk) or robotically
announce "I am an AI assistant" every message.

### F3. Domain-specific conversation flows
**What:** purpose-built handling for the client's real edge cases — above-ground pool connection
kits (answer compatibility before the sizing questionnaire), the sizing questionnaire itself
(collect volume/ground/indoor/season/cover → recommend with the "always oversize" rule), returns
policy (answer the 14-day/restocking rules *first*, then capture details), damaged-delivery
2-day reporting window, trade/bulk pricing scheme.
**Where:** dedicated blocks throughout the system prompt.
**Why it's rare:** this is the client's actual business logic encoded — the opposite of a generic
template. It's why the demo feels like it was built by someone who understands pool heat pumps.

### F4. Human, on-brand tone enforcement
**What:** plain text only, contractions, 2–4 sentence replies, one question at a time, at most one
💧 emoji, and a hard ban on robotic closings — enforced in both the prompt (F-level) and code
(E2).
**Where:** `## STYLE` block + `Clean Reply`.

---

## G. Operations & the owner dashboard

### G1. Daily catalog sync
**What:** a scheduled 04:00 scrape of the live site refreshes all 525 products' prices and stock
into Convex (guarded by B6), so the AI's "fast search" layer never drifts far from reality.
**Where:** `HP4P — Catalog Sync` workflow (`oHHvN1UjjO2XDeQT`) → `syncProducts`.

### G2. Full conversation logging, both channels
**What:** every message (chat turns and full voice-call transcripts) is logged to the
`conversations` table — feeding the dashboard's live feed and per-customer transcript view.
**Where:** `Log User Message`/`Log Aqua Reply` (chat), `Log Call Transcript` (voice events).

### G3. Live owner console (realtime, not polled)
**What:** the dashboard subscribes to Convex with **reactive subscriptions**, so when a customer
sends a message the owner's screen updates with no refresh — a lead card slides in, counters tick,
the message appears. It shows the pipeline funnel by stage, sentiment, AI briefs, escalation
queue with mark-handled, bookings, per-customer transcripts (chat turns and parsed voice calls),
and the live-takeover composer (D2).
**Where:** `demo/dashboard.html` + `dashboard.ts` (`data`, `transcript`, `markHandled`,
`replyToCustomer`).
**Why it's rare:** turning the data the concierge already generates into a live business
cockpit — with realtime subscriptions, not a refresh button — is the difference between a
screenshot and a system.

---

## Quick reference — "features a normal n8n dev wouldn't build"

If you only skim one thing, it's this list:

1. **Shared memory across chat + voice** — a phone call updates what the website chat knows.
2. **Zero-latency intelligence** — memory analysis runs *after* the reply is sent.
3. **Structured living brief** (stage/sentiment/objections/next-action), merged every turn.
4. **Never-guess grounding** — every fact retrieved live; gaps escalate to a human, not a guess.
5. **Data-layer sold-out/accessory filtering** — because prompt rules failed in production.
6. **Truthful "cheapest"** via real numeric sort, not the LLM's guess.
7. **Photo understanding** → equipment/error ID → auto product search.
8. **Live voice→chat link push** — a clickable link appears in chat mid-call.
9. **Owner live-takeover** — type from the dashboard into the customer's live chat.
10. **LLM fallback model** + retry — survives an OpenAI outage.
11. **Deterministic output cleanup in code** — markdown/filler stripped after the model.
12. **Catalog prefetch + exact-name injection** — never misses a product named mid-booking.
13. **Timezone-aware bookings** — "tomorrow" resolves to a real date; knows if you're open now.
14. **Booking self-service with phone-match verification.**
15. **Catalog-wipe safety guard** — a failed scrape can't blank the shop.
16. **Layered auth** (shared secret / session-id / token) matched to each caller.
17. **Error-code refusal** and other audit-hardened anti-fabrication rules.
18. **Realtime owner dashboard** over the same data — live, not polled.

---

## Honest limits (so nobody oversells on a call)

- **Memory tracking is same-browser** (localStorage). Incognito or cleared storage = a fresh
  anonymous visitor until they give a phone/email again. Cross-device linking is ready in the
  schema (phone/email indexed) but activates only once contact details are captured.
- **The voice→chat push and owner-takeover only reach a customer whose web chat is still open.**
  A phone caller can't receive a chat push (SMS is the fallback, and the SMS node still needs a
  provider key).
- **The AI can't see live order records yet** — WISMO/returns route to the team with details
  captured. Live WooCommerce order lookup is a planned next step (needs read-only API keys).
- **Running costs / exact per-model sizing** are deliberately kept to the "team confirms" step —
  both for accuracy and because sizing is the client's lead funnel (see `ADVANCED-FEATURES-SPEC.md`).

---

*Verified against the live system 2026-08-06. Source of truth: n8n workflows
`59LhwS1sLq4iyhq6`, `jhmS8vAdQQwVtTM6`, `BmG8K2ob6cbdeg0o`, `oHHvN1UjjO2XDeQT`;
`convex-backend/convex/*.ts`; `demo/index.html`; `demo/dashboard.html`.*
