# Deep-Dive Findings — E-commerce Ops & "Gold" Services

**Research date:** 2026-07-18 (second-pass audit: technical support, delivery, trade, product pages, help subdomain, sitemaps)

---

## New Confirmed Findings

### F1. They started building a HubSpot Service Hub portal — and stalled ⭐ THE GOLD FIND
- `help.heatpumps4pools.com` is **HubSpot-hosted** (`_hcms/mem/login` URLs, `X-Hs-*` response headers).
- The **root URL returns 404**, even though the main site's Technical Support page links customers to it.
- `/knowledge-base` works (6 categories: FAQs, Troubleshooting, General, Getting Started, Support, Safety) but is **visibly half-built**: placeholder `email@email.com` in the footer, dead social links, thin content, empty search state.
- Ticket submission + customer portal (track tickets) exist in skeleton form.
- Support SLA is **"aim to reply within 48 hours, Mon–Fri"** — slow for customers with a dead heat pump.
- Their support page also advertises an "AI Chat Assistant" and "WhatsApp (Coming Soon)" — **aspirations announced but not delivered.**

**Why this is gold:** they've already *bought* the HubSpot stack (CMS + Service Hub + Forms), already *decided* they want a self-service portal, AI chat, and WhatsApp — and stalled on execution. Finishing a system the client already started and publicly promised to customers is the easiest possible sale: no convincing needed on "why", only "we'll get it done." And it hands us the keys to their HubSpot portal, which every other service in this roadmap plugs into.

### F2. Delivery/freight coordination is heavily manual
- Heat pumps ship **palletized, kerbside-only, tail-lift lorry** — the classic "we'll call you to book you in" freight flow.
- International: **"email us with your shipping address and we will give you a quote"** — every non-standard order is a manual quote cycle.
- Customers must **check for damage before signing** — damage disputes after signature are rejected, meaning delivery-day communication really matters and there is none automated.
- ~3-day dispatch on in-stock units, no visible automated tracking/dispatch notifications.

### F3. Catalog scale makes product data ops a real cost
- **521 products, 131 categories** on WooCommerce, with attribute-driven variations (pool size, model, cover size, options — confirmed by the four `pa_*` attribute sitemaps).
- Multi-brand catalog (Thermotec, Duratech, Calorex, Astral, Zodiac, Zealux, etc.) means **supplier price lists, stock levels, and spec sheets arrive from many sources** and someone keys them in by hand.
- Product sitemap updated daily — someone is actively maintaining this catalog manually right now.

### F4. Warranty is a promise with no visible system
- 3-year parts & labour + 5-year compressor/heat-exchanger warranties advertised on product pages.
- **No warranty registration flow anywhere** — no serial-number capture at/after purchase, so warranty claims presumably start with "find your invoice and email us photos."

### F5. Trade channel is 100% manual
- Trade page is thin; application = call or email. No portal, no trade pricing tier online, no reorder flow — for the customer segment with the **highest lifetime value** (installers reorder constantly).

---

## The Gold Services (E-commerce Systems That Kill Manual Work)

### G1. Finish & Automate Their Support Hub ⭐ pitch this first
**What:** Complete the stalled HubSpot Service Hub build — fix the 404 root, populate the knowledge base (seeded from their product manuals/PDFs, which already exist as downloads), wire the ticket portal properly, and deliver the AI chat + WhatsApp channel they already promised customers.
Then automate the ticket flow with n8n:
- Auto-triage inbound tickets by product/brand/issue type (Claude classification of ticket text + attached photos)
- Auto-attach the matching manual/wiring diagram and suggest the relevant KB article instantly — many tickets self-resolve before a human touches them
- Route warranty-shaped tickets down the warranty path (see G3), spare-parts-shaped tickets to a parts quote
- SLA watchdog: escalate anything untouched at 24h so "aim for 48h" becomes "guaranteed same/next day"
**Kills:** repetitive first-response work, manual manual-hunting, 48h response times.
**Why they'll buy:** it's *their own half-finished project*. Zero persuasion needed.

### G2. Order-to-Doorstep Fulfillment Automation
**What:** n8n pipeline on WooCommerce order events:
- Order placed → instant confirmation SMS/email with realistic freight expectations (kerbside, tail-lift, pallet — set expectations *before* delivery day)
- Dispatch → tracking + delivery-day SMS: "check for damage BEFORE signing" reminder with a 60-second photo checklist (directly reduces their damage-dispute losses)
- Delivery booking-in: automated SMS/email slot confirmation instead of phone tag with the courier
- International quote requests: form → n8n calculates weight/dims from the product data + destination zone → drafts the freight quote for one-click staff approval instead of a from-scratch email every time
**Kills:** delivery phone tag, manual international quoting, post-delivery damage disputes.

### G3. Warranty Registration & Claims System
**What:** Post-purchase automation — after delivery, customer gets a link to register their unit (serial number + install date + installer). n8n stores it against the HubSpot contact + WooCommerce order.
- Claims then start from a known unit: model, age, warranty tier auto-resolved, no invoice archaeology
- Auto-schedule outreach: year-1 service reminder, pre-winter "winterize your heat pump" campaign (sells winter covers they already stock), end-of-warranty service offer
- Registered units become a **serviceable install base** — recurring servicing revenue and perfectly targeted spare-parts/chemicals marketing
**Kills:** warranty-claim email archaeology; **creates** a recurring-revenue asset they don't have today.

### G4. Supplier → Catalog Data Pipeline
**What:** n8n ingestion for supplier price lists/stock feeds (CSV/XLSX/email attachments → parsed → diffed against the 521-product WooCommerce catalog):
- Price changes staged for one-click approval, then bulk-applied via WooCommerce API (margin rules enforced automatically)
- Stock status sync so "in stock in the UK" on product pages is live truth, not hand-edited text
- Low-stock alerts ahead of seasonal demand spikes (feeds the weather-trigger service #9)
**Kills:** hand-keying price/stock updates across 521 products; prevents selling out-of-stock units and stale pricing errors.

### G5. Trade Portal & B2B Reorder Automation
**What:** Trade application form → n8n vetting/enrichment → auto-provision a WooCommerce trade role with tiered pricing. Then: one-click reorder links, monthly statement emails, back-in-stock alerts on the SKUs each installer actually buys, and a dedicated trade fast-lane in the support triage (G1).
**Kills:** manual trade onboarding and phone/email reordering for their highest-LTV segment.

---

## How This Reshapes the Pitch

**The one-two punch:**
1. **G1 (finish their Service Hub)** is the door-opener — it's their own stalled project, publicly promised to customers, and the root URL 404ing *from their own support page* is mildly embarrassing once pointed out. Cheap to deliver, instant visible win, and it gets us admin access to their HubSpot.
2. **Concierge Widget (01) + Lead Processing (02)** then plug straight into the HubSpot foundation G1 establishes.
3. **G2–G5** become the retainer: ongoing e-commerce ops automation, each one killing a named manual workflow their staff does today.

**Positioning line:** "You've already built half of this — we finish it, connect it, and automate everything around it."
