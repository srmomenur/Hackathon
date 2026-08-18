# HeatPumps4Pools — Deep Site Audit: Gaps & Corrections

**Audit date:** 2026-07-18 (second-pass deep crawl — full sitemap, raw HTML inspection, subdomains, marketplace footprint)
**Purpose:** Findings missed by the original roadmap, plus corrections to assumptions in `README.md`, `02-Lead-Processing-Automation-Plan.md`, and `03-Ecommerce-Ops-Gold-Services.md`.

---

## A. New Service Opportunities (not in the original roadmap)

### A1. Multichannel / Multi-Store Sync Hub ⭐ (biggest scoping miss)
**Finding:** HeatPumps4Pools Ltd is not one store — it's a group:

| Channel | URL / Evidence |
|---|---|
| Main store (WooCommerce) | heatpumps4pools.com — 521 products, 131 categories |
| Sister store (WooCommerce) | thewoodenpoolstore.co.uk — same Ltd, same Basildon address |
| Sister store | woodenpondstore.co.uk — same group |
| eBay UK store | ebay.co.uk/str/heatpumps4pools |
| Amazon | Listed as a purchase channel on their own returns form |
| B&Q marketplace | Listed as a purchase channel on their own returns form |

**Problem:** Every manual workflow in the roadmap (stock, pricing, orders, returns, reviews, support) is actually multiplied across 3 webstores + 3 marketplaces, with no visible sync layer.
**Solution:** n8n multichannel hub — single source of truth for stock/pricing pushed to all stores and marketplace listings; unified order ingestion into one ops view/CRM; consolidated support and returns across channels.
**Why profitable:** Prevents overselling and stale marketplace prices, kills triple data entry, and roughly doubles the realistic scope (and contract value) of G2/G4, cart recovery, and review automation.
**Priority:** Flagship-tier. Every other e-commerce service should be scoped group-wide, not per-store.

### A2. Returns / RMA Automation
**Finding:** The returns flow (`/returns-form/`, WPForms Lite) is paper-based: customer fills the form → gets an emailed copy → **must print it and put it in the box**. No RMA numbers, no status tracking, no restock workflow. The form's channel dropdown (website / eBay / Amazon / B&Q / Wooden Pool Store / phone) proves returns already span all channels.
**Solution:** RMA portal + n8n workflow — auto-issued RMA numbers, return labels, status emails/SMS, inspection checklist, restock/refund/replacement branches, cross-channel intake.
**Why profitable:** A clean, nameable manual-work kill; fewer lost/untraceable returns; faster refunds = better reviews.

### A3. Competitor Price-Match Automation
**Finding:** The `/price-match-promise/` process is fully manual — "send us the link (URL) … and we will look at it for you," via phone/email, Mon–Fri 9–5. They publicly claim "the lowest on the internet" with no system backing it.
**Solution:** n8n competitor price-monitoring for the top ~50 SKUs with margin guardrails; auto-drafted match/beat responses for staff approval; alerting when a competitor undercuts.
**Why profitable:** Kills a manual research task, turns a reactive promise into proactive pricing intelligence, and protects the claim their marketing already makes.

### A4. Urgent free-fix door-openers (goodwill wins, ~zero build cost)
1. **The primary sizing form is broken.** `/heat-pump-sizing-form/` (indexed in their sitemap) contains a placeholder multi-step form whose step-2 fields are literally labeled *"Question 1 / Question 2 / Question 3"* — and the `<form id="multiStepForm">` has **no action and no submit handler**. It cannot deliver a lead anywhere. Their #1 lead-gen CTA silently eats leads.
2. **Help portal root 404s.** `help.heatpumps4pools.com/` returns 404, while `/knowledge-base` under it is live (HubSpot, 6 categories). A root redirect is a 5-minute fix.
3. **SEO hygiene:** stale `/home-2/` page indexed in the sitemap; duplicate `/trade/` + `/trade-account/` pages.

---

## B. Corrections to Existing Plans

### B1. Lead pipeline premise is wrong (affects `02-Lead-Processing-Automation-Plan.md`)
Original assumption: the sizing form is a native HubSpot form already landing in HubSpot.
**Reality:** the working sizing form variants (outdoor/indoor/above-ground) run **WPForms form #10435** — same as the contact form. **Both** lead channels are WPForms; nothing natively reaches HubSpot. This *strengthens* the pitch (the whole lead funnel is CRM-invisible) but the build must ingest WPForms → HubSpot for every form, not just `/contact-us/`.

### B2. HubSpot tracking is only partially installed
`hs-scripts.com/146766853` is present on product pages and the outdoor sizing form, but **absent from the homepage and the contact page**. Attribution and HubSpot collected-forms scraping are partial at best. Add "fix HubSpot script deployment sitewide" as a step-1 task alongside G1.

### B3. They already advertise an AI assistant that doesn't exist (strengthens `01-AI-Concierge-Widget-Plan.md`)
The `/technical-support/` page shows a **"Chat and AI Assistant"** tile — *"our AI support tool can handle many questions right away… we'll escalate you to a human expert"* — but the tile is a **dead box with no link**, and no chat widget loads anywhere on the site (confirmed via raw HTML: no HubSpot chat, Tawk, Tidio, Intercom, etc.). Also listed: "WhatsApp Support — Coming Soon." Pitch line: **"make the thing you already advertise real."**

### B4. Trade portal already exists — re-scope G5 (affects `03-Ecommerce-Ops-Gold-Services.md`)
`trade.heatpumps4pools.com` is live (minimal shell page), and `/trade-account/` now advertises one-click online ordering, tiered discounts up to 20%, and 30-day credit applications. G5 changes from "build a trade portal" to **"verify/finish the portal and automate around it"**: credit-application workflow, trade reorder nurture, trade pricing sync (feeds A1).

### B5. Support ticketing is behind a login wall
"Submit a Help Request" on `/technical-support/` links to `help.heatpumps4pools.com/_hcms/mem/login` — customers must register/log in to a HubSpot portal before they can even open a ticket, on top of the stated 48-hour SLA. Factor friction removal (public ticket form + AI triage) into G1.

### B6. Schema reality is more nuanced (refines service #6)
Product pages **do** have Product/Offer JSON-LD (`availability: InStock`, `priceValidUntil: 2027-12-31`) via Yoast. What's missing:
- **AggregateRating/Review markup** — because they have essentially **zero on-site product reviews**. Review automation (#2) must feed WooCommerce product reviews too, not just Google — that's what unlocks star snippets.
- **Organization schema** sitewide; homepage has only a bare Yoast WebPage graph.

### B7. Misc. confirmed context (enriches existing services)
- **Meta ads are live:** Facebook Pixel `1136886580387710` + a Conversions-API gateway on-site → concrete hook for weather-triggered ad automation (#9) and a Woo→CAPI conversion feedback loop.
- **No email marketing platform detected** (no Klaviyo/Mailchimp/ActiveCampaign anywhere) → cart recovery (#5) needs a platform decision baked into scope.
- **Finance options exist** (Klarna, PayPal Credit 0% for 4 months) → abandoned-cart flows should push "0% finance" messaging.
- **Freight reality:** kerbside pallet delivery, "check before signing or we can't accept damage claims" policy, order tracking = basic Woo order-ID lookup with no carrier-level freight tracking → confirms G2's damage-claim-prevention angle.
- **150+ field engineers** claimed for servicing/repairs, booked entirely by phone/email quotation → confirms the booking-system need inside the concierge flagship (#1).

---

## C. Revised Headline Pitch Order

1. **Free-fix door-openers (A4)** — broken sizing form + help-portal 404 + HubSpot script gaps. Costs us nothing, proves competence, gets admin access.
2. **G1 Service Hub finish** + **B5 friction removal** — their own stalled, customer-promised project.
3. **#1 AI Concierge** — now pitched as "the AI assistant your support page already promises" (B3).
4. **#3 Lead pipeline** — corrected scope: WPForms→HubSpot ingestion for *all* forms (B1) + sitewide tracking fix (B2).
5. **A1 Multichannel sync hub** — the group-wide operations play; folds in G4 and re-scoped G5 (B4).
6. **A2 RMA automation** + **A3 price-match automation** — nameable manual-work kills, natural upsells once trusted.
