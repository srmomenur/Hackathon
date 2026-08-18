# HP4P — Phase 2 Roadmap: Advanced Automation Ideas (confirmed 2026-07-18)

**23 confirmed ideas** researched and approved by Rafiul for the Phase 2 pitch/build. Everything is WordPress/WooCommerce-native — triggered by Woo webhooks + read-only REST keys (see main `README.md` §6b), orchestrated in n8n, logged to Convex so the Phase 2 dashboard shows all of it (conversations, calls, bookings, service requests, hot leads, notifications, campaigns).

**Research anchors:** post-purchase flows have the highest open rate of any automated email (~60%); automated SMS earns ~$0.74/send vs $0.15 for campaigns; 3-touch appointment reminders cut no-shows ~40%; a pool-service company pilot lifted plan renewals from 52% → 71% with a 3-touch renewal sequence. Sources at bottom.

**Priority top-5 for the pitch:** #1+#2 (order flow wow) · #3 (order tracking in chat/voice) · #12 (recurring service plans — changes their business model) · #7 (review engine — cheapest credibility win) · #19 (WhatsApp — their site already promises it).

---

## Group A — Order lifecycle automation

**1. Instant order confirmation (email + SMS).** `order.created` webhook → n8n → branded email + SMS within seconds: order ID, items, total, delivery expectation (~3 days), and "save this order ID — track it any time by chatting with or calling Melissa."

**2. Dispatch / on-the-way notification.** Status → shipped/completed → email + SMS: "Your Thermotec Neo is on the way — arriving in 1–2 days." Heat-pump special: pallet-delivery prep instructions (kerbside only, 2–3 people needed, clear access, inspect before signing) — prevents failed deliveries of heavy pallets.

**3. Order tracking via chat + voice (order ID).** The WISMO tool: customer gives order ID + postcode/email verification → live status from `/wc/v3/orders`. Turns the #1 support intent from honest-fallback into a real answer on both channels.

**4. Proactive delay alerts.** Order stuck in "processing" beyond X days → automatic apology email with revised ETA + owner flagged. Kills complaints before they're born.

**5. Delivery-day follow-up + warranty registration.** Day after delivery: "Everything arrive OK?" + installation tips + book-an-installer link + warranty registration (captures model + serial → feeds #10, #13, #23).

## Group B — Post-purchase revenue & retention

**6. Install follow-up sequence.** D+3: "Need a hand installing?" → one-click engineer booking. Upsells installation on every unit sold.

**7. Review engine.** D+14 happiness check: happy → Google review link (78 reviews today vs "award-winning" positioning — biggest cheap credibility lever); unhappy → routed to support before a public 1-star. Mirrors Rafiul's existing Review Engine pattern.

**8. Seasonal care campaigns.** October: "Winterise — freeze damage isn't covered by warranty" + model-specific winter cover offer (they sell them). March: "Pre-season start-up check." Targeted by purchase history.

**9. Consumables replenishment.** Chemicals buyers get replenishment reminders sized to purchase volume.

**10. Aging-unit upgrade campaigns.** Units last 10–15 years; owners of 8+ year-old units (order history / warranty registrations) get trade-in/upgrade offers.

## Group C — Services side (their differentiator)

**11. Service booking lifecycle.** Confirmation email/SMS → day-before SMS → "engineer on the way" morning SMS → post-visit summary + review ask. 3-touch reminders cut no-shows ~40%; every avoided no-show saves an engineer's wasted trip.

**12. Annual service plans (recurring revenue) ⭐.** Sell a yearly heat pump health-check plan; system auto-reminds when service is due and renews with a 3-touch sequence (pool-company pilot: 71% vs 52% renewal). Melissa pitches and books it in chat and on calls. Turns one-off buyers into recurring clients.

**13. Smart fault triage.** Error-code + model manuals ingested into the KB; photo-of-data-plate model ID (mid-call SMS photo link on voice — parent plan §6b); pre-filled ticket with model/serial/photos → engineer arrives knowing the fault, carrying the right parts.

**14. Quote follow-up automation.** Sizing consultations auto-generate a written PDF quote + 2-touch follow-up ("still comparing? we price match"). Slow manual quotes currently lose comparison shoppers.

## Group D — Capture & credibility

**15. Abandoned cart recovery.** Cart webhook → 1h/24h email + SMS: "Still thinking about the Neo? Not sure it's the right size? Ask Melissa." Sizing doubt is THE abandonment reason in this niche — recovery paired with AI sizing chat is unique.

**16. Public SLA promise.** "We respond in under 48h — tracked" badge on the site, powered by real dashboard SLA data.

**17. Review showcase automation.** New 5-star reviews auto-formatted into the site testimonial section / social posts.

**18. Trade account automation.** Application processing, welcome sequence, trade reorder reminders around their 20%-discount trade portal (currently zero automation).

## Group E — Channel expansion

**19. WhatsApp channel ⭐.** Their support page literally says "WhatsApp — Coming Soon". Deliver it: same Melissa brain on WhatsApp Business API; order updates (#1, #2) land there too — far higher UK consumer engagement than email.

**20. Post-conversation transcript email.** "Summary of what we discussed + the models Melissa recommended" after chat/call — shoppers comparing 3 sites come back to the one that emailed them their own sizing.

**21. Outbound callback automation.** After-hours hot leads get an automatic morning call queue with an AI-written briefing per lead — closes the loop today's lead capture opens.

## Group F — Competitive edge & customer win-back (added 2026-07-18)

**22. Competitor offer monitoring + counter-campaigns.** n8n scheduled scraper watches competitor pool-heating sites (prices, sales, bundle offers, delivery promises) weekly → digest to the owner ("Competitor X dropped inverter prices 10% / launched free-install bundle") → owner approves a counter-offer → targeted email/SMS to relevant past customers and hot leads ("Price-match promise: we match or beat — here's our current offer"). Feeds the price-match promise with live ammunition and keeps the client ahead of the market instead of reacting late.

**23. Past-customer proactive service check-in ⭐.** Mine the order/service history: every past customer gets a periodic personal-feeling SMS/email — "We installed your Thermotec Neo in March 2024 — how's it running? All good, or anything we can help with?" Replies route to Melissa: problem → fault triage (#13) or engineer booking (#11); all good → review ask (#7) + service plan pitch (#12). Reactivates the dormant customer base (their most valuable untapped asset), catches faults before angry calls, and generates servicing revenue + reviews from customers who'd otherwise never return.

---

## Dependency map

| Needs | Ideas unlocked |
|---|---|
| Woo read-only REST keys (README §6b — 2-min client task) | 3, 4, 10, 15, 22-history, 23-history |
| Woo webhooks (order.created / status / cart) | 1, 2, 4, 5, 15 |
| SMS provider (Twilio/Vonage UK number, opt-in at checkout) | 1, 2, 11, 15, 22, 23 |
| Email sender (Brevo/Postmark + branded templates) | all email ideas |
| WhatsApp Business API | 19 |
| Manuals/error-code ingestion | 13 |
| Nothing new (existing stack) | 7, 14, 16, 17, 20, 21 |

**Compliance note:** SMS/email marketing to past customers needs opt-in / soft opt-in under UK PECR+GDPR — transactional messages (#1–5, #11) are fine; marketing ones (#8–10, #15, #22, #23) should use the existing-customer soft opt-in with unsubscribe. Build opt-in capture into checkout + Melissa conversations from day one.

*Sources: [Omnisend post-purchase data](https://www.omnisend.com/blog/post-purchase-messaging/) · [Klaviyo post-purchase guide](https://www.klaviyo.com/blog/post-purchase-emails) · [Housecall Pro follow-up automation](https://www.housecallpro.com/resources/how-to-automate-customer-follow-ups-home-services/) · [AnovaGrowth recurring revenue](https://anovagrowth.com/blog/automated-recurring-revenue-service-businesses) · [Repair-CRM reminders guide](https://www.repair-crm.com/2026/05/18/automated-customer-appointment-reminders-the-2026-guide-for-small-field-service-teams)*
