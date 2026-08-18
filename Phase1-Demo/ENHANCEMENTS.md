# HP4P Concierge — Channel Enhancement Backlog (chat + voice)

Ideas to make the two channels themselves more advanced ("no one has this" tier). Distinct from `PHASE2-ROADMAP.md` (23 business-automation ideas). Status 2026-07-19: customer memory + analyze-then-respond **built** (`PHASE1.5-MEMORY.md`) — absorbed original idea A3.

## Part A — First wave (proposed 2026-07-18)

**Signature moves:** A1 Photo → model/fault ID ✅ BUILT. A2 Mid-call SMS links — 🟡 PARTIALLY BUILT (2026-07-19): `send_product_link` tool live on voice — when a caller wants a product, Melissa offers to text the link; on a phone call she uses the known caller number (no asking), on a web call she collects + reads back the number digit-by-digit; resolves the correct unit (accessory-filtered) and link. **Blocked only on an SMS provider key** (Twilio/etc.) — the `Send SMS (needs provider key)` node in workflow `jhmS8vAdQQwVtTM6` is a placeholder; add httpBasicAuth (AccountSid:AuthToken) + real Account SID URL to go live. Same pipe extends to photo-upload links / booking confirmations later. ~~A3 Cross-channel memory~~ ✅ BUILT. A4 Instant branded PDF quote in chat (sizing → PDF with logo/model/price/validity → download + email; demoable). A5 Weather-aware advice (postcode → live weather → "3 days to reach 28°C"; small effort, demoable).

**Widget-as-app:** A6 Rich product cards (image/price/stock/buttons). A7 In-chat sizing calculator (sliders). A8 Side-by-side comparison tables. A9 Personalized running-cost calculator (£/day from tariff). A10 Proactive engagement (product-page dwell / exit-intent triggers). A11 Multilingual auto-detect (they ship EU-wide).

**Voice receptionist:** A12 Real UK phone number for demo (~$2/mo, client dials live — huge). A13 Warm transfer with whisper briefing (office hours) / callback promise (after hours). A14 Dropped-call recovery SMS. A15 Returning-caller recognition by caller ID (profiles ready — phone indexed).

**Brain:** A16 Bundle composer ("best setup under £2,000" → pump+cover+kit+install). A17 Sentiment-aware escalation (frustration → owner WhatsApp alert + priority flag). A18 Self-learning KB loop (unanswered questions clustered → owner approves → KB grows).

**Recommended Phase 1.5 demo-wow package:** A1, A4, A5, A6, A7, A12.

## Part B — Second wave (proposed 2026-07-19)

**Exploit the memory system:**
- **B1 Proactive next-best-action greeting ⭐** — returning visitor → Melissa opens with their stored next_best_action ("Welcome back Priya — confirm your Wednesday survey?"). Tiny build on existing profiles.
- **B2 Mid-flow rescue nudge** — silence mid-booking → 2-min gentle nudge ("hold that slot?").
- **B3 Owner's daily AI digest** — 8am email/WhatsApp: hot leads, bookings, top objection of the week (from profiles table). Retainer glue.
- **B4 Objection & demand analytics** — cluster objections/interests across profiles → monthly content/offer insights.

**Widget experience:**
- **B5 Page-context awareness** — widget knows which product/section is on screen → contextual first message. Demoable on landing page.
- **B6 "Continue on your phone" QR handoff** — scan → same conversation continues on mobile (visitor_id in link). Cross-device memory in 10 seconds.
- **B7 Voice-note input in chat** — hold-to-talk, Whisper transcription (older demographic bridge).

**Production credibility:**
- **B8 Nightly self-testing ⭐** — auto-replay ~20 golden questions vs expected facts nightly, alert on drift. "Your AI tests itself while you sleep."
- **B9 AI call-QA scoring** — every call transcript scored (accuracy/tone/resolution/never-guess compliance) → quality trend + flagged calls.
- **B10 Spend guard** — daily OpenAI/Retell cost tracking, cap + alert. Answers "what does it cost to run?" with a live number.

**Smart context:**
- **B11 Postcode intelligence** — one postcode → delivery coverage (Scottish exclusions), region sizing, local weather.
- **B12 Confidence-gated human approval loop** — unsure answer → owner one-tap approve/correct → reply lands back in the same thread AND joins the KB permanently.

**Max-impact-per-hour picks:** B1 + B5 + B6 (demo magic on existing infra), then B8 + B3 (production credibility). B2/B7/B12 = strong Phase 2 retainer items.
