# Service #1 Deep Dive — AI Concierge Widget (Chat + Voice, Live-Data Grounded)

**Reference:** Speedy iRepair (speedyirepair.com) — dual-channel widget (chat + click-to-call) in the corner of the site. Good reference because it's the same hybrid business shape as HeatPumps4Pools: sells products (phones / heat pumps) **and** offers bookable services (repairs / installation, tech support, indoor pool design consults).
**Confirmed via site audit (2026-07-18):** HeatPumps4Pools currently has **zero** live chat, **zero** booking calendar, and the sizing form does not return an instant result — every path (sizing form, installation booking, tech support) routes to "call us Mon–Fri 9–5 or email." This is a real, confirmed gap, not an assumption.

---

## 1. What We're Building

A single AI concierge, exposed through **two channels that share one brain**:

- **Channel A — Chat widget:** embedded bottom-right on every page (like the Speedy iRepair example), for browsing customers who'd rather type.
- **Channel B — Voice:** click-to-call inside the widget for on-site visitors, *plus* an actual phone-answering agent (Retell AI, same pattern as CoolReceptionist/ServiceVoice) so after-hours/overflow calls to their existing numbers (01268-206560 / 0844-8806749) get answered instead of going to voicemail.

Both channels hit the **same tool layer and knowledge base**, so a customer gets an identical, accurate answer whether they type or talk.

**The non-negotiable requirement (per your brief):** the agent must never guess. Every price, stock status, or appointment slot it gives out comes from a **live tool call** at the moment of the conversation — not from a static script or a stale embedding. If a tool call fails or data isn't available, it says so and offers a human callback. This is what makes it trustworthy enough to actually book appointments and quote prices unsupervised.

---

## 2. The Problem: They Don't Have the Backend Either

This isn't just a widget project — it's two builds:

1. **The concierge itself** (chat + voice, tool-calling, conversation design)
2. **The live systems it needs to query**, which mostly don't exist yet:
   - No booking/scheduling system for installation, technical support, or indoor pool design consultations (currently: phone/email only)
   - Product pricing/stock *does* exist (WooCommerce), but nothing external can query it live yet
   - No unified way to check "can we actually service this postcode on this date" — the installation page just says "most areas in the UK, please contact us"

So the plan below builds the backend booking/inventory bridge first — the widget is the last-mile UI on top of it.

---

## 3. Architecture

```
                    ┌─────────────────────────┐
   Chat widget  ───▶│                         │
   (web, embedded)  │      n8n orchestration   │◀─── Voice (Retell AI agent,
                    │      layer (webhooks)    │      inbound phone number /
   Voice call   ───▶│                         │      click-to-call)
   (in-widget)      └───────────┬─────────────┘
                                 │
                     ┌───────────┼────────────────┐
                     ▼           ▼                ▼
              ┌───────────┐┌───────────┐  ┌───────────────┐
              │  Claude    ││ Tool layer │  │  Knowledge     │
              │  Sonnet    ││ (function  │  │  base (RAG)    │
              │  (reasoning││  calling)  │  │  — FAQs, specs,│
              │  + convo)  ││            │  │  warranty terms│
              └───────────┘└─────┬─────┘  └───────────────┘
                                 │
        ┌────────────────┬──────┼───────┬──────────────────┐
        ▼                ▼              ▼                  ▼
 ┌─────────────┐ ┌──────────────┐ ┌────────────┐  ┌────────────────┐
 │ WooCommerce  │ │ Booking/     │ │  HubSpot    │  │  Dashboard DB   │
 │ REST API     │ │ Scheduling   │ │  (existing  │  │  (conversation  │
 │ (live price, │ │ system (NEW  │ │  CRM — logs │  │  + booking logs │
 │ stock, specs)│ │ — built by us│ │  every lead)│  │  for reporting) │
 └─────────────┘ │ via n8n +    │ └────────────┘  └────────────────┘
                  │ Google Cal/  │
                  │ Cal.com)     │
                  └──────────────┘
```

**Why n8n as the hub:** every tool call (stock check, slot check, booking write, HubSpot log) is a workflow, not custom backend code — matches how you've built every other client system, and means the client isn't locked into a black-box app; you can hand over or extend any piece independently.

---

## 4. Channel A — Chat Widget

- Lightweight embeddable JS widget, same visual pattern as the Speedy iRepair reference (bottom-right, brand-colored, persistent across pages).
- Every message → n8n webhook → Claude with tool-calling → response streamed back.
- Handles: "what heat pump do I need for an 8x4m pool," "is the Thermotec Neo in stock," "how much is installation," "can someone come out next Tuesday," "what's your warranty."
- Escalation path: if the customer asks something outside the tool layer's scope (complaint, custom quote, unusual technical edge case), the widget offers a warm handoff — capture contact details, log to HubSpot, flag for a human, same as a lead form does today but with the qualifying conversation already captured. (Full channel-aware escalation mechanics: section 6c.)

## 5. Channel B — Voice

- **In-widget click-to-call:** same agent, voice interface, for visitors who'd rather talk than type (a meaningful chunk of this customer base skews older/less chat-first).
- **Inbound phone coverage:** connect the agent to their existing numbers for after-hours/weekend coverage (confirmed gap: phones are Mon–Fri 9–5 only, and pool-buying browsing peaks evenings/weekends per the seasonal "Make The Most Of Summer" positioning). During business hours it can either ring through to staff first with the agent as overflow, or handle simple queries (stock/price/booking) and route anything complex straight to a human — client's choice.
- Built on Retell AI, same stack as your CoolReceptionist/ServiceVoice builds — proven pattern, not a new technology bet.

## 6. Tool Layer (the part that makes it trustworthy)

| Tool | Queries | Used for |
|---|---|---|
| `get_product_recommendation(pool_size, pool_type)` | WooCommerce product/attribute data (`pa_pool-size`, `pa_cover-size`, `pa_model`) | "Which heat pump fits my pool" |
| `check_stock(sku_or_model)` | WooCommerce REST API | "Is the Neo Inverter in stock" |
| `get_price(sku_or_model)` | WooCommerce REST API | Live price, not a cached figure |
| `get_available_slots(service_type, postcode, date_range)` | New booking system | Installation / tech support / design consult scheduling |
| `book_appointment(...)` | New booking system | Confirms and writes the slot |
| `lookup_model(model_text)` | Model alias table → WooCommerce REST API | Customer names a model in chat or on a call ("my Thermotec 12kW inverter") → fuzzy-match against the 521-product catalog → live specs, price, stock, compatible spares — never answered from training data |
| `identify_from_photo(image)` | Claude vision + model alias table + WooCommerce | Customer uploads a photo (ideally the data/rating plate) → extract brand, model, serial → resolve to a catalog product → same live-info path as `lookup_model` |
| `create_support_ticket(model, issue, photos, contact)` | HubSpot Service Hub API | Fault photo or unresolved technical issue → auto-creates a ticket pre-filled with identified model, serial, photos, and conversation transcript; matching manual auto-attached (feeds the G1 triage flow) |
| `log_to_hubspot(contact, conversation_summary, intent)` | HubSpot API | Every conversation becomes a tracked lead/activity — makes the CRM they already pay for actually work (ties into the HubSpot lifecycle service from the main roadmap) |
| `escalate_to_human(reason, channel)` | Channel-aware handoff (see 6c) | Complaints, edge cases, high-value trade enquiries — behavior differs by channel: chat handoff, phone transfer, or web-call callback loop |

If any tool call errors or returns "no data," the agent's instructions require it to say so explicitly and offer a callback — it does not fill the gap with a plausible-sounding guess. This is a prompt/guardrail design point worth testing hard before launch, since it's the whole trust proposition.

## 6b. Photo & Model Identification (both channels)

**Chat channel:** the widget accepts image upload. Two customer journeys:
- **"What model do I have?"** → agent asks for a photo of the **data/rating plate** (the sticker with model + serial number), not the unit shell — heat pump casings look near-identical across brands, so the plate is the only reliable identification source. Vision extracts model + serial → `lookup_model` resolves it against the catalog → agent responds with live specs, price of the current equivalent, compatible spare parts, and warranty status.
- **"It's showing an error / it's broken"** → agent asks for a photo of the display/error code + data plate → identified model pulls the matching manual's troubleshooting section from the knowledge base → agent walks through the safe self-service fixes. If unresolved, `create_support_ticket` fires automatically with model, serial, photos, and full transcript attached — the ticket lands in HubSpot Service Hub already triaged (bridges directly into the G1 support-automation flow from `03-Ecommerce-Ops-Gold-Services.md`).

**Voice channel:** photos can't travel down a phone line, so the voice agent uses the **mid-call SMS link pattern**: "I've just texted you a link — snap a photo of the sticker on the side of your unit." The link opens a minimal upload page tied to the live call's session ID; when the photo arrives, n8n runs the same `identify_from_photo` path and the result is injected back into the ongoing call context, so the agent continues seamlessly ("Thanks — that's a Thermotec Inverter Plus 12kW, and I can see it's the 2023 model...").

**Spoken model numbers need a confirmation loop:** speech-to-text reliably mangles alphanumeric model codes ("HP zero-nine-five" → "HP 95"). The voice agent must always read back its fuzzy match for confirmation ("Just to check — that's the Thermotec Neo Inverter 9 kilowatt?") before acting on it, and fall back to the SMS photo link when confidence is low.

**Identification confidence rule:** same never-guess principle — if vision can't resolve the model confidently (blurry plate, unknown brand, model not in catalog), the agent says so and routes to a human with the photo attached, rather than acting on a probable-but-unverified match.

## 6c. Human Handoff — Channel-Aware Escalation Design

When the agent can't handle a customer (out-of-scope question, complaint, low-confidence identification, explicit "I want to speak to a person"), the handoff mechanics differ per channel because the channels have different technical constraints:

**Chat widget → live human takeover:**
- During business hours: `escalate_to_human` pings staff (Slack/SMS + HubSpot inbox) with the conversation so far; a human joins the same chat thread and the AI steps back. Customer never has to repeat themselves.
- After hours / no human available within ~2 minutes: agent says so honestly, collects name + phone + preferred callback time, logs the full transcript to HubSpot, and notifies the owner with a summary. No dead-end "please call us Monday."

**Inbound phone call (real PSTN number) → live call transfer:**
- Retell's `transfer_call` hands the live call to the owner's mobile — **warm transfer with whisper**: the owner hears a 10-second AI summary ("Trade customer, wants bulk pricing on 5 Thermotec units") before being connected, so they answer informed.
- Transfer rules are time-aware and configurable: transfer during agreed hours; outside those hours the agent takes a message instead of ringing the owner at midnight — message + summary lands via SMS/email and as a HubSpot task for morning follow-up.
- If the owner doesn't pick up the transfer: agent recovers gracefully ("I couldn't reach a colleague right now — can I take your number and have them call you back?") and falls through to the callback flow below.

**Web click-to-call (in-widget voice) → callback loop, NOT transfer:**
- **Hard technical constraint:** Retell web calls run over WebRTC, not the phone network — they **cannot be transferred to a PSTN number**. So the agent never promises a transfer on this channel.
- Instead: agent collects the customer's phone number (and reads it back digit-by-digit to confirm — misheard callback numbers are the #1 failure mode here), then n8n immediately sends the owner an SMS/notification containing the number, the customer's name, and an AI-written call summary with the reason for escalation, plus a HubSpot task so it can't be forgotten.
- Customer-facing framing: "I'll have someone call you back within [X minutes / first thing tomorrow]" — a concrete promise, tracked by the HubSpot task's SLA.
- Optional upgrade later: the system can auto-place an outbound PSTN call to the customer's number and bridge it — but v1 keeps it simple with the notify-owner-to-call-back loop.

**Every escalation, regardless of channel, writes the same record:** HubSpot contact + transcript + escalation reason + owner-notification timestamp — so the dashboard (section 8) can report escalation rate, reasons, and callback follow-through, and unanswered-question patterns feed back into the knowledge base.

## 7. The Booking/Scheduling System (net-new build)

Since nothing live exists today:
- n8n-orchestrated scheduling backed by Google Calendar (one calendar per installer/technician or per region, whichever matches how they actually staff jobs — needs a discovery call to confirm) or Cal.com if a simpler unified view is preferred.
- Service types configured: Installation, Technical Support/Repair, Indoor Pool Design Consultation — each with its own duration, lead time, and (if relevant) region/technician assignment.
- Double-booking prevention: n8n checks live calendar availability before ever offering a slot to the agent.
- This system is reusable infrastructure — once it exists, it also powers the servicing/repair booking automation and installation reminders already listed as Service #6 in the main roadmap, so this isn't throwaway scaffolding.

## 8. Dashboard

A reporting layer so the client can see the concierge working, not just trust that it is:

- **Volume:** conversations per day/week, split chat vs. voice, business-hours vs. after-hours
- **Intent breakdown:** % asking about price, stock, booking, warranty, general — this doubles as market research (feeds the content/FAQ pipeline, Service #9)
- **Conversion:** quotes given → bookings made, chats → leads logged in HubSpot
- **Missed-hours capture:** how many after-hours/weekend contacts were caught that would previously have gone to voicemail — this is the single number that proves the ROI case
- **Unanswered/escalated questions log:** surfaces gaps in the knowledge base to fix, and gaps in the FAQ/blog content to write

Build: a lightweight internal dashboard (Convex + Next.js, matching your existing SaaS stack) pulling from the same conversation/booking logs n8n writes — not a new data source, just a view on top of what's already being captured.

---

## 9. Phased Rollout

| Phase | Deliverable | Depends on |
|---|---|---|
| **0. Discovery** | Confirm WooCommerce API access, HubSpot API access, service types + technicians + regions, current install/support workflow, desired hours of autonomous coverage | Client input |
| **1. Backend** | Booking/scheduling system live, WooCommerce price/stock bridge, knowledge base (FAQs, warranty terms, specs) assembled | Phase 0 |
| **2. Chat channel** | Widget built, embedded, tool-calling tested against real scenarios | Phase 1 |
| **3. Voice channel** | Retell agent built on the same tool layer, phone routing configured | Phase 1, can run parallel to Phase 2 |
| **4. Dashboard** | Reporting layer live | Phases 2–3 producing data |
| **5. Soft launch** | Widget live during business hours as a human-backed assistant; voice live for after-hours only (lowest-risk entry point) | Phases 2–4 |
| **6. Full launch + iterate** | Extend to full autonomous coverage once accuracy is proven; feed dashboard's unanswered-question log back into the knowledge base | Phase 5 + monitoring period |

**Recommended entry point:** start voice coverage as **after-hours/overflow only** — it only has to beat "voicemail," which is a low bar and a safe place to prove reliability before trusting it with business-hours traffic.

---

## 10. Why This Solves Their Problem *and* Is Profitable

**Problems solved (all confirmed, not assumed):**
- Zero after-hours/weekend coverage on a seasonal, impulse-driven product → currently lost leads, now captured
- No instant sizing/pricing → slow manual quote turnaround loses comparison-shopping buyers → now instant
- No booking system for installation/support/design consults → manual phone tag → now self-service
- HubSpot installed but underused → every conversation now auto-logs as a tracked, scored lead

**Profit mechanism:**
- Pure incremental revenue from after-hours capture (not cannibalizing existing sales — those hours currently convert to zero)
- Higher quote-to-close rate from instant, accurate responses instead of delayed manual replies
- Staff time freed from repetitive "is it in stock / how much / when are you free" calls, redirected to closing and installs
- Dashboard gives them real demand-pattern visibility (what people ask, when) — useful input for staffing, stock, and the seasonal marketing automation (Service #10 in the main roadmap)

**This absorbs Services #1 and #2 from the main roadmap into one flagship build** — it's the single highest-leverage thing to pitch first, and everything else in the 10-service list (HubSpot automation, trade nurture, cart recovery, schema, monitoring, content, seasonal automation) either plugs into or builds on top of what this phase creates.
