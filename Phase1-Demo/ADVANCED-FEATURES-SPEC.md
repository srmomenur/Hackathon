# HP4P Concierge — Advanced Features Build Spec

*Written 2026-07-20. Research-backed build specification for three features.*

This is a **build spec**, not an idea list. Every figure here was verified against a live
source on 2026-07-20 — sources are cited inline. Where something could not be verified it
is marked **UNVERIFIED** rather than guessed.

Related docs:
- `ENHANCEMENTS.md` — channel idea backlog (this spec makes A7/A9 concrete)
- `PHASE2-ROADMAP.md` — business automation backlog (this spec makes B3 concrete)
- `PHASE1.5-MEMORY.md` — the memory system the dashboard reads from

---

## Contents

1. [Feature 1 — Sizing & Running-Cost Calculator](#feature-1--sizing--running-cost-calculator)
2. [Feature 2 — Owner Dashboard](#feature-2--owner-dashboard)
3. [Feature 3 — Proactive Follow-Up](#feature-3--proactive-follow-up)
4. [Live bugs found during research](#live-bugs-found-during-research)
5. [Build order & effort](#build-order--effort)
6. [Questions for the client](#questions-for-the-client)

---

# Feature 1 — Sizing & Running-Cost Calculator

**Goal:** replace LLM-generated sizing and cost numbers with deterministic tool output, so
figures are always correct and always traceable to a source.

## Why this matters most

Sizing is HP4P's number one customer question, and it is currently the **weakest** part of
the system. The agent answers from prose in the knowledge base. When a customer's pool
falls outside the examples in that prose, GPT-4o does not decline — it produces a
plausible-sounding kW figure and a plausible £/month. Both are invented.

This is the same failure class already caught in the July audit (fabricated Apex COP,
invented Scotland exclusion, invented E03 diagnosis). Prompt-only guardrails have now
failed **four times** on this project. Numbers are worse than prose, because confident
arithmetic is harder for a reader to spot as wrong.

## Research findings

### 1.1 The real sizing table is published — and our KB has it wrong

Source: [Above Ground Pool Heat Pump Sizing Guide](https://heatpumps4pools.com/above-ground-pool-heat-pump-sizing-guide/)

HP4P publish a full 5 × 3 matrix (pool size × season):

| Pool | Volume | May–Sept | April–Oct | All Year |
|---|---|---|---|---|
| 10ft × 30" | 5.5 m³ | Thermotec Mini 4/5kW | Thermotec Mini 5kW | Inverter Pro 12kW |
| 4m × 2m × 1m | 8 m³ | Thermotec Mini 5kW | Neo Inverter 5.4/7kW | Inverter Pro 17kW |
| 12ft × 30" | 8.1 m³ | SunSpring 5kW or 8kW | Neo Inverter 7kW | Inverter Pro 17kW |
| 16ft × 48" | 20.9 m³ | SunSpring 12kW | Neo Inverter 15.5/18.4kW | Inverter Pro 20kW |
| 30ft × 16ft × 4ft (9 × 5 × 1.2m) | 54 m³ | Inverter Pro 20kW | Inverter Pro 24kW | Inverter Pro Vertical 34kW |

**Stated assumptions (all columns):** target water 30 °C, sized for South East England.
- May–Sept: uncovered 6 h/day, lowest ambient **+15 °C**
- April–Oct: uncovered 4 h/day, lowest ambient **+5 °C**
- All year: uncovered 2 h/day, lowest ambient **−5 °C**

**Golden rule, quoted verbatim from their site:**
> "Always oversize a heat pump so please choose a LARGER size than those shown where possible"

**The bug:** our KB (`seedData.ts` → "Sizing rules of thumb", and `knowledge-base/sizing-guide.md`)
compresses the season columns into one sentence:

> *"For April–October or all-year use, go up one or more sizes."*

That is materially wrong. The real jumps are far larger than "one size":

| Volume | May–Sept | All Year | Multiplier |
|---|---|---|---|
| 5.5 m³ | 4–5 kW | 12 kW | **~2.7×** |
| 8 m³ | 5 kW | 17 kW | **3.4×** |
| 20.9 m³ | 12 kW | 20 kW | 1.7× |
| 54 m³ | 20 kW | 34 kW | 1.7× |

**Live consequence:** a customer asking *"8 m³ pool, I want to swim all year"* will most
likely be told ~7 kW. The correct answer is 17 kW. An undersized heat pump never reaches
target temperature → complaint, return, reputational damage for the client. This is a
business risk, not a demo cosmetic.

### 1.2 HP4P's own running-cost figures date from 2009

Source: [Savings from using a swimming pool heat pump heater](https://heatpumps4pools.com/savings-from-using-a-swimming-pool-heat-pump-heater/)

Their published worked example:

- Heat Perfector 32 kW, rated 19.3 A = **4.63 kW electrical draw**
- Electricity at **9p/kWh** — explicitly *"NPower Sign Online 14 Tariff, June 2009"*
- 4.63 kW × 9p = 41.6p per hour
- 4 hours/day = **£1.66 per day**

Current UK rate — [Ofgem price cap](https://www.ofgem.gov.uk/information-consumers/energy-advice-households/energy-price-cap-unit-rates-and-standing-charges):

| Period | Electricity unit rate (direct debit, inc. VAT) |
|---|---|
| Apr–Jun 2026 | 24.67p/kWh |
| Jul–Sep 2026 | 26.11p/kWh |

Recalculated at 26.11p: 4.63 kW × 26.11p × 4 h = **£4.84/day** — roughly **2.9×** their
published figure.

**Second problem:** our KB states **"£3.33 per day"** for the same 32 kW unit. That matches
neither their published £1.66 nor the corrected £4.84. It is **unsourced** and must be
removed. (It is also live on the demo landing page — see [Live bugs](#live-bugs-found-during-research).)

### 1.3 Per-model kW data IS available (good news)

The product catalogue currently carries no kW field. `products.jsonl` schema:

```
name, category, price, price_min, details, in_stock, search_text
```

Price is a **range across variants** (`"£1,195 – £1,450"`), so a specific kW variant cannot
be priced. But the WooCommerce Store API does expose it:

```
GET https://heatpumps4pools.com/wp-json/wc/store/v1/products?search=Apex%20Inverter%20Vertical

name: Thermotec Apex Inverter Vertical Heat Pump
id:   64650
type: variable
ATTR: Power Output (KW) -> ['8kw', '11kw']
```

**`Power Output (KW)` exists as a product attribute, with per-variation pricing.** The
scraper (`scrape-products.mjs`) simply does not read it today. No manual data entry needed.

> **Note:** the Apex Vertical listing exposes only 8 kW and 11 kW, while our KB claims the
> Apex range is "5kW–24kW". Likely separate horizontal/vertical products. To be resolved
> when the scraper is extended.

### 1.4 HP4P deliberately do not publish a sizing algorithm

Source: [Heat pump sizing](https://heatpumps4pools.com/heat-pump-sizing/)

The sizing page is a **lead-capture form** (name, email, postcode + pool details) offering a
"FREE Pool Heat Pump Sizing" consultation. No algorithm, no calculator.

**Strategic implication:** sizing *is* their lead funnel. If our bot hands out instant final
sizing, it cannibalises the thing that generates their enquiries.

The correct design keeps the human confirmation step — which is simultaneously the accurate
choice and the commercially aligned one. This should be presented to the client as a
feature, not a limitation.

## Design

### Tool 1 — `sizePool` (Convex, deterministic)

**Inputs:** length, width, avg depth (or volume m³) · above-ground / in-ground · indoor /
outdoor · season (May–Sept / Apr–Oct / All year) · target temp · cover usage · region

**Logic:**
1. Compute volume = L × W × avg depth
2. **Above-ground:** exact lookup against the published 5 × 3 matrix; interpolate between
   rows by volume
3. **Beyond 54 m³, or in-ground:** return `needs_human: true` → route to the free sizing
   consultation. *No in-ground table is published; we will not invent one.*
4. Always apply and surface the "always oversize" rule
5. Always append the team-confirms step

**Output shape:**
```json
{
  "volume_m3": 20.9,
  "season": "all_year",
  "recommended": { "model": "Thermotec Inverter Pro", "kw": 20 },
  "basis": "Published HP4P above-ground sizing guide, 30°C, SE England",
  "oversize_note": "HP4P advise choosing larger where possible",
  "needs_human": false,
  "confirm": "The team will confirm this with a free sizing check"
}
```

Every response carries `basis` — so any number can be traced to its source. That is the
whole point of the feature.

### Tool 2 — `runningCost` (Convex, deterministic)

**Requires:** electrical draw per model (kW in, *not* heat output kW). Not currently held —
see [Questions for the client](#questions-for-the-client).

**Rate source:** an **admin-editable Convex config row**, default 26.11p. Not hardcoded —
Ofgem revises quarterly, and a hardcoded rate becomes the next £3.33.

**Output:** £/hour, £/day at N hours, £/season — **always displaying the rate used**
("at 26.11p/kWh, Ofgem cap Jul–Sep 2026") so the figure is auditable by the customer.

### Data work — extend the scraper

Add to `scrape-products.mjs`: read the `Power Output (KW)` attribute and per-variation
price. Store `kw` and `price_per_variant` on the product record so `sizePool` output can be
matched to a real, purchasable SKU.

### KB fix (do this regardless of the tools)

1. Replace the "go up one or more sizes" sentence with the real 5 × 3 matrix
2. Remove the unsourced "£3.33 per day"
3. Keep `faqs.md` / `sizing-guide.md` and `seedData.ts` in sync — they have drifted before

## Effort

| Task | Est. |
|---|---|
| KB sizing fix (live bug) | 0.5h |
| Scraper: kW + per-variation price | 1.5h |
| `sizePool` tool | 1.5h |
| `runningCost` tool | 1h |
| n8n + Retell wiring, prompt update | 1.5h |
| Testing | 1h |
| **Total** | **~7h** |

> Earlier estimate of "2–3h" was wrong — it did not account for the product-data work.

---

# Feature 2 — Owner Dashboard

**Goal:** convert the demo from "a chatbot" into "your sales pipeline". This is the single
strongest asset for closing the deal.

## Scope rule

**The dashboard surfaces only data the system already writes.** No new fields, no new
logging, no schema changes.

**Explicitly out of scope** (each would require schema changes):
- ❌ **Recorded calls** — no `call_id` or recording URL is stored anywhere
- ❌ **Top questions / topic analytics** — `conversations` has no topic field
- ❌ **Follow-up actions** — see Feature 3

> An earlier verbal pitch mentioned recorded calls and top questions. That was stated before
> the schema was checked and was incorrect. Both are excluded here.

## Verified data available

From `convex/schema.ts` (read 2026-07-20):

| Table | Fields | Indexes |
|---|---|---|
| `leads` | name, phone, email, intent, notes, channel, **hot_lead**, created_at | `by_created` |
| `bookings` | reference, name, phone, service, preferred_date, preferred_time, notes, channel, status, created_at | `by_created`, `by_reference`, `by_phone` |
| `escalations` | visitor_id, channel, question, reason, customer_name, customer_phone, **status**, created_at | `by_status` |
| `profiles` | visitor_id, name, phone, email, **stage, sentiment, brief**, last_channel, updated_at | `by_visitor`, `by_phone`, `by_email` |
| `conversations` | session_id, channel, role, message, created_at | `by_session` |

`profiles.brief` is an AI-written per-customer summary already being generated by the
`Analyze Exchange` node. Surfacing it costs nothing and demos extremely well.

**Known index gap:** `conversations` has no `created_at` index — only `by_session`. A
"today's activity" query is therefore a full table scan. Fine at demo data volumes; worth
adding before production.

## Panel → field mapping

| Panel | Source | Fields used |
|---|---|---|
| Stat cards | `leads`, `bookings`, `escalations` | counts + `created_at` for 7-day sparkline |
| Hot leads | `leads` | `hot_lead` |
| Channel split | `leads` / `conversations` | `channel` |
| Lead pipeline | `profiles` | `stage` |
| Sentiment indicator | `profiles` | `sentiment` → colour |
| AI brief | `profiles` | `brief` |
| Live feed | `conversations` | `message`, `role`, `channel`, `created_at` |
| Transcript | `conversations` | `by_session` |
| Escalation queue | `escalations` | `question`, `reason`, `status` + mark-handled |
| Bookings | `bookings` | `reference`, `service`, `preferred_date`, `status` |

Not one new field.

## Layout

- **Top strip:** 5 stat cards with 7-day sparklines — Leads Today · Hot Leads · Bookings ·
  Open Escalations · Chat/Voice split
- **Left:** lead pipeline in columns by `profiles.stage`; each card shows name, channel
  icon, sentiment as a colour dot, elapsed time
- **Centre:** live conversation feed, messages appearing as they arrive
- **Right:** detail panel — `profiles.brief` at top, full transcript below rendered as a
  real chat, contact details, "Mark handled" for escalations

Visual direction follows the landing page (dark navy + cyan) so both read as one product.
Tabular numerals for all figures.

## The demo moment

Use **Convex reactive subscriptions** (`onUpdate` via `convex/browser`), not HTTP polling.

During the meeting the client sends a message from their own phone → the dashboard updates
**with no refresh**: a lead card slides in, counters tick, the message appears in the feed.

This is existing data presented live. It is the difference between a screenshot and a
system.

## Technical plan

- **File:** `demo/dashboard.html`, deployed to Vercel alongside the existing demo
- **Client:** `convex/browser` with subscriptions
- **Convex queries:** `dashboard.stats`, `dashboard.leads`, `dashboard.feed`,
  `dashboard.escalations`, plus a `markHandled` mutation
- **Landing page:** add an outline-style **"Owner Dashboard"** button beside the existing
  "Get Free Sizing Advice" CTA — keeping that CTA intact preserves the illusion that the
  landing page is a real customer site
- **Auth:** none, per client-demo decision

> ⚠️ **Data protection note.** The dashboard exposes customer names, phone numbers, emails
> and full transcripts. With demo data this is fine. The moment real customer data enters
> this database, an unauthenticated public URL is a UK GDPR exposure and must be gated.
> Recorded here so the decision is deliberate rather than forgotten.

## Two things to verify before building (~10 min)

1. **Is `conversations.session_id` the same value as `profiles.visitor_id`?**
   If not, transcripts cannot be joined to leads and the detail panel breaks.
2. **What values do `stage` and `sentiment` actually take?**
   The pipeline columns depend on this. An earlier assumption of
   "Browsing → Sizing → Quoted → Booked" was **a guess, not observed data**. The database
   was reset on 2026-07-20, so the only source of truth is the `Analyze Exchange` prompt in
   n8n workflow `59LhwS1sLq4iyhq6`.

## Effort

| Task | Est. |
|---|---|
| Verify joins + Convex queries | 1.5h |
| Live subscription wiring | 1h |
| Dashboard UI | 3h |
| Landing page button | 0.25h |
| Test + deploy | 1h |
| **Total** | **~6.5h** |

> Earlier estimate of "3–4h" assumed a simple static table. Live subscriptions plus a
> premium UI is realistically 6–7h. The excluded extras (recorded calls, topic analytics)
> were never inside this number.

---

# Feature 3 — Proactive Follow-Up

**Goal:** demonstrate that the system recovers lost revenue rather than only answering
questions. This is the core of the retainer/upsell story.

## Flow

```
n8n Schedule trigger (hourly)
  → Convex staleLeads:
        created_at < now − 24h
        AND followed_up_at == null
        AND no booking exists with the same phone
  → for each lead: email / SMS containing their intent + product link
  → Convex markFollowedUp(lead_id)
```

## Blockers — cannot be built without these

| Blocker | Why it blocks |
|---|---|
| 🔴 **`leads.followed_up_at` field does not exist** | Without it the cron re-sends to the same lead every hour, forever. This is a schema change — the only one in this spec. |
| 🔴 **No email sender configured** | Nothing to send with |
| 🔴 **SMS provider key missing** | The `Send SMS` node in workflow `jhmS8vAdQQwVtTM6` is still a placeholder (see `ENHANCEMENTS.md` A2) |

## Demo technique

Set the staleness window to **2 minutes** instead of 24 hours for the demo. The client
creates a lead during the meeting and receives the follow-up on their own phone minutes
later, live. That is the moment that sells the feature.

## ⚠️ Legal — client decision required

UK **PECR** governs unsolicited marketing by SMS and email. A follow-up to someone who
volunteered their number while requesting a quote arguably falls under soft opt-in, but:

- An **opt-out must be included** in every message ("reply STOP" / unsubscribe link)
- The client must make this call — it is **their** legal exposure, not ours

Implementation will include opt-out by default, and the client will be advised in writing.

## Effort

| Task | Est. |
|---|---|
| `followed_up_at` schema + migration | 0.25h |
| `staleLeads` query + `markFollowedUp` | 0.75h |
| n8n cron workflow | 1h |
| Email provider wiring | 1h |
| Opt-out handling | 0.5h |
| **Total** | **~3.5h** (email only; SMS blocked on provider key) |

> Earlier estimate of "2h" omitted the dedupe field, opt-out and provider wiring.

---

# Live bugs found during research

These exist **now**, independently of the three features above.

### 🔴 1. Wrong running cost on the demo landing page

`demo/index.html` displays **"£3.33 / day"** in two places — the hero sub-heading
("from just £3.33 a day in running costs") and the stat card ("Running cost (large 32kW
unit)").

That figure matches no source. HP4P publish £1.66/day (at 2009 prices); recalculated at the
current Ofgem rate it is ~£4.84/day. If the client cross-checks against their own website
they will find a mismatch on the most prominent number on the page.

**Fix:** ~15 minutes. Either state £4.84/day with the rate cited, or remove the specific
figure.

### 🔴 2. Wrong sizing guidance in the knowledge base

The "go up one or more sizes" sentence — see [1.1](#11-the-real-sizing-table-is-published--and-our-kb-has-it-wrong).
Currently causing materially undersized recommendations for April–Oct and all-year
customers.

**Fix:** ~30 minutes, and worth doing before any client demo.

### 🟠 3. OpenAI tier-1 rate limit (pre-existing, unresolved)

Verified live on 2026-07-20: `x-ratelimit-limit-tokens: 30000`. Each chat turn consumes
8–15k tokens, giving roughly 2–3 turns per minute across all concurrent users. Two people
in the chat widget simultaneously can trigger a 429 and the fallback apology.

**Options:** raise cumulative OpenAI spend to $50 (Tier 2), or route via OpenRouter
(`https://openrouter.ai/api/v1`, OpenAI-compatible — no tier system on paid models, and it
makes a future Claude switch a one-string change).

> Correction to an earlier claim: the **voice** agent runs on Retell's hosted LLM and does
> **not** consume this quota. The risk is chat-side only — narrower than previously stated,
> but real.

---

# Build order & effort

Recommended sequence:

| # | Item | Est. | Depends on |
|---|---|---|---|
| 0 | Fix £3.33 on landing page | 0.25h | — |
| 0 | Fix KB sizing table | 0.5h | — |
| 1 | **Owner dashboard** | 6.5h | nothing external ⭐ |
| 2 | Sizing + running-cost calculator | 7h | client spec sheets |
| 3 | Proactive follow-up | 3.5h | email provider + client legal sign-off |

**Total: ~17.75h**

**Why the dashboard first:** it has no external dependencies — no provider keys, no client
data, no legal sign-off. Everything it needs already exists in Convex. The calculator waits
on per-model electrical draw figures; follow-up waits on an email provider and a legal
decision.

The two bug fixes (item 0) should happen before any client demo regardless of what else is
built.

---

# Questions for the client

**For the calculator (Feature 1):**
1. **Is there an in-ground sizing table?** Only the above-ground guide is published. Without
   one, in-ground enquiries will be routed to the human consultation.
2. **Per-model electrical draw (amps or kW input)** — spec sheets needed. Running costs
   cannot be calculated from heat output alone.
3. **Instant sizing, or preserve lead capture?** Sizing is currently their lead funnel. Our
   recommendation is to keep the "team confirms" step — accurate *and* commercially aligned.
4. **Confirm the sizing table is current.** We will encode their published figures exactly;
   if the table has been superseded internally, we need the current version.

**For follow-up (Feature 3):**
5. **PECR sign-off** — do they consent to automated follow-up messaging, with opt-out?
6. **Which email provider / sending domain?**
7. **SMS provider account** — still outstanding from `ENHANCEMENTS.md` A2.

**General:**
8. **Running-cost messaging.** Their published figures are from 2009 at 9p/kWh. Current
   rates make heat pumps roughly 3× more expensive to run than their site implies. They may
   want to refresh this across their own marketing — a useful observation to hand them
   regardless of whether we build anything.
