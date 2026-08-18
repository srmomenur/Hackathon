# Service — Lead Processing Automation (Capture → CRM → SMS Campaign → Hot-Lead Handoff)

**Confirmed context (site audit, 2026-07-18):** HeatPumps4Pools runs **two disconnected lead-capture channels**:
1. **Sizing form** (`/heat-pump-sizing-form/`) — a native HubSpot form (portal `146766853`, form ID `7530b285-fc72-446b-81c9-b48ae2db4f12`) wrapped in a custom multi-step UI. Fields: first name, last name, email, postal code, 3 open questions (pool details). **This already lands in HubSpot** — but nothing acts on it afterward.
2. **Contact form** (`/contact-us/`) — a separate **WPForms** plugin form, posting to `/contact-us/`. This almost certainly just emails `info@heatpumps4pools.com` and **never reaches HubSpot** — a second, invisible-to-CRM lead pool.

Both channels currently dead-end the same way: a human eventually reads an email or a HubSpot contact record and has to manually decide what to do next. No lead gets an instant response, no lead gets scored, and nothing distinguishes a browsing tire-kicker from someone ready to buy today.

---

## 1. What We're Building

A single n8n pipeline that turns **every** form submission — from either channel — into a fully worked lead:

**Capture → Normalize → Create/Update CRM record → Score → SMS campaign → Watch for buying signals → Hand off to a human the moment it's hot.**

The point isn't just "send a text" — it's that a lead never sits untouched, every lead gets a consistent CRM record regardless of which form they used, and a human only gets pulled in at the exact moment a lead is worth their time.

---

## 2. Architecture

```
 HubSpot sizing form  ──┐
 (native HubSpot         │
  webhook on submit)      │
                          ▼
 WPForms contact form ──▶ n8n webhook  ──▶  Normalize lead data
 (via WPForms webhook       (single entry     (name, email, phone,
  connector, or a small      point)            pool details, source,
  wp_hook → n8n webhook                        consent flag)
  if Pro webhooks aren't                             │
  available)                                          ▼
                                          ┌─────────────────────────┐
                                          │  HubSpot: find-or-create │
                                          │  contact, tag source,    │
                                          │  set lifecycle stage     │
                                          └────────────┬────────────┘
                                                        ▼
                                          ┌─────────────────────────┐
                                          │   Lead scoring engine    │
                                          │   (rule-based v1, see §4)│
                                          └────────────┬────────────┘
                                     ┌──────────────────┴───────────────────┐
                                     ▼                                      ▼
                          ┌────────────────────┐                ┌────────────────────┐
                          │  SMS campaign       │                │  Score ≥ hot        │
                          │  (Twilio, staged    │───engagement──▶│  threshold at ANY   │
                          │  sequence, see §3)  │   triggers      │  point → escalate   │
                          └────────────────────┘   re-scoring    └──────────┬─────────┘
                                                                             ▼
                                                              ┌───────────────────────────┐
                                                              │  Human handoff (§5):       │
                                                              │  Slack/SMS alert + full    │
                                                              │  lead dossier, HubSpot     │
                                                              │  owner assignment + task,  │
                                                              │  auto-pause SMS drip       │
                                                              └───────────────────────────┘
```

---

## 3. Capture Layer — Unifying the Two Channels

| Channel | Current state | What we build |
|---|---|---|
| HubSpot sizing form | Already creates a HubSpot contact | Add a HubSpot **workflow trigger → webhook action** firing to n8n the moment a new/updated contact comes from this form, carrying all field data (pool details, postal code) |
| WPForms contact form | Emails staff only, no CRM trace | Connect via WPForms' native **Webhooks addon** (if on Pro) posting straight to an n8n webhook; if not available, a small WordPress hook (`wpforms_process_complete`) fires the same payload to n8n. Either way, zero change to the form the customer sees. |

Both paths land in the **same n8n normalization step**, so downstream logic (scoring, SMS, handoff) doesn't care which form the lead came through — it just sees one consistent lead object with a `source` tag.

---

## 4. Lead Scoring — Defining "Hot"

**v1 (ship first): rule-based scoring**, transparent and easy for the client to sanity-check:

| Signal | Points | Why |
|---|---|---|
| Provided phone number + SMS consent | +10 | Prerequisite for the whole pipeline — no phone, no campaign |
| Pool size / question answers indicate a large pool or commercial job | +15 | Bigger job = bigger order value |
| Answer mentions urgency ("this week," "ASAP," "before summer," specific date) | +20 | Time-sensitive buyers convert faster and need a human now, not a drip |
| Submitted via sizing form (vs. general contact) | +10 | Higher-intent channel — they've already engaged with a specific product need |
| Replies to an SMS in the campaign | +25 | Active engagement is the strongest live signal |
| Clicks a link in an SMS (e.g. "see recommended models") | +20 | Concrete buying-stage behavior |
| No response after full SMS sequence completes | 0, moves to low-priority nurture | Not hot — but not lost either, folds into the longer-term nurture sequence (existing HubSpot lifecycle service) |

**Threshold:** score ≥ 50 → escalate to human immediately, regardless of where in the SMS sequence they are.

**v2 (upgrade path once v1 is proven):** feed the free-text question answers and any SMS reply text through Claude for intent classification (genuinely asking to buy now vs. just researching) instead of relying on keyword rules alone — same pattern as the tool-calling/reasoning layer in the Concierge Widget build (`01-AI-Concierge-Widget-Plan.md`), and reusable once that system exists.

---

## 5. SMS Campaign — "One Type" Sequence

A short, staged sequence — not a blast — timed to give a real person a natural window to reply before the next message goes out. Content adapts to what the lead actually asked for (sizing help vs. general enquiry vs. trade), pulled from their form answers:

| Step | Timing | Purpose | Example content direction |
|---|---|---|---|
| 1. Instant acknowledgment | Immediately on submission | Confirm receipt, set expectation, open the reply channel | "Thanks for reaching out to HeatPumps4Pools — we've got your pool details. Reply here anytime, or let us know if you'd like a call." |
| 2. Value / answer their actual question | +1–2 hours | Give something useful, not just "we got it" — e.g. a link to their recommended model range based on the pool size they gave | "Based on what you told us, here's the heat pump range that'd suit your pool: [link]. Any questions, just reply." |
| 3. Nudge | +1 day (only if no reply/click yet) | Light social proof / reason to act | Reference reviews, price-match guarantee, or seasonal timing ("get set up before the warm weather hits") |
| 4. Final check-in | +3 days (only if still no engagement) | Last low-pressure touch before dropping to long-term nurture | "Still thinking it over? We're here whenever you're ready — no pressure." |

**Any reply or link click at any step immediately triggers re-scoring** (§4) rather than waiting for the sequence to finish — a hot reply on step 1 escalates right away; the rest of the sequence only plays out for leads that stay quiet.

**Compliance (UK — PECR/GDPR):** requires explicit SMS-marketing consent captured at the form (checkbox, not pre-ticked), a clear sender identity, an opt-out (STOP) keyword handled automatically, and no messages outside reasonable hours. This needs to be added to both forms if not already present — worth confirming with the client before launch.

---

## 6. Human Handoff — What "Hot" Actually Triggers

The moment a lead crosses the threshold:
1. **HubSpot:** lifecycle stage updated to "Sales Qualified," owner assigned (round-robin or by region/product line if they want that granularity), a task created with a due time (e.g., "call within 30 min").
2. **Notification:** Slack/SMS/email to the sales team with a **full lead dossier** — not just "here's a lead," but name, contact info, original question/answers, which SMS step triggered the escalation, and the actual reply text if that's what tipped it — so the rep isn't starting cold.
3. **SMS drip auto-pauses** for that lead — no risk of a human calling while the bot is also texting.
4. **Optional (once Service #1 concierge exists):** the AI voice agent can attempt an immediate outbound call to a hot lead before or alongside the human alert, so the very hottest leads get a live voice response in minutes, not whenever staff next checks Slack.

---

## 7. Reporting

Folds into the same dashboard built for the Concierge Widget (`01-AI-Concierge-Widget-Plan.md`, §8) rather than a separate tool:
- Leads captured per day, split by source (sizing form vs. contact form) — first time this split will even be visible, since contact-form leads aren't in HubSpot today
- SMS engagement rate (replies/clicks) per campaign step
- Hot-lead rate and average time-to-human-handoff
- Leads that finished the sequence with no engagement (nurture pipeline size)

---

## 8. Phased Rollout

| Phase | Deliverable |
|---|---|
| 0. Discovery | Confirm WPForms plan/webhook capability, confirm SMS consent language on both forms (add if missing), agree scoring thresholds and campaign copy with the client |
| 1. Capture unification | Both forms flowing into one n8n pipeline, one consistent HubSpot contact record regardless of source |
| 2. Scoring + SMS campaign | Rule-based scoring live, 4-step SMS sequence running end to end |
| 3. Human handoff | Slack/task/owner-assignment wired up, tested against real hot-lead scenarios |
| 4. Reporting | Dashboard view live (shared with Concierge Widget dashboard build) |
| 5. Iterate | Tune scoring thresholds and message copy against real reply data; evaluate Claude-based intent scoring (v2) once volume justifies it |

---

## 9. Why This Solves Their Problem and Is Profitable

**Problem solved:** two lead channels, one of which is completely invisible to their CRM; every lead currently waits for a human to notice and manually triage it, with no distinction between a hot buyer and a casual browser.

**Profit mechanism:**
- **Zero leads lost to the WPForms blind spot** — recovers a channel that currently has no CRM trace at all
- **Faster response = higher close rate** — instant acknowledgment plus a same-day value message beats "we'll get back to you," especially against competitors a buyer is comparison-shopping
- **Sales time protected, not wasted** — reps only get pulled in for leads that have already shown real buying signals, instead of triaging every enquiry manually
- **Compounding with existing services:** this is the concrete build-out of the "HubSpot + n8n Lead Lifecycle Automation" item in the main roadmap — it doesn't add a new tool, it makes the CRM they already pay for do the job it was bought for
