# n8n → Code migration

## Outcome

`automation-server/` replaces the four n8n workflows with one versioned
TypeScript service. **Supabase PostgreSQL and Storage** replace Convex as the
source of truth for products, knowledge, leads, bookings, profiles and
transcripts.

| Previous n8n workflow | Code replacement | Public endpoint / command |
| --- | --- | --- |
| AI Concierge Chat | OpenAI tool-calling loop | `POST /api/chat` |
| Voice token | Retell REST API call | `POST /api/voice/token` |
| Retell tool dispatcher | Supabase tool adapter | `POST /api/retell/tool?token=...` |
| Retell events / transcript logging | Event receiver | `POST /api/retell/events?token=...` |
| Catalog Sync (04:00 UK) | scheduled TypeScript command | `npm run sync:catalog` |

The old n8n instance must remain enabled until the new service passes the
cutover checklist below. Do not point the live page at a placeholder URL.

## Setup

1. Run `npm install` inside `automation-server/`.
2. In Supabase SQL Editor, run
   [`automation-server/supabase/schema.sql`](automation-server/supabase/schema.sql).
   Copy `.env.example` to `.env`, then fill the Supabase project URL and the
   server-only service-role key plus the provider credentials.
3. Start locally with `npm run dev`, then verify `GET /health`.
4. Deploy it to a persistent Node.js host (Railway, Render, Fly.io, VPS, or
   Vercel Node runtime). Add the same environment variables in that host.
5. Restrict `ALLOWED_ORIGIN` to the deployed demo/site domain. Keep all API
   keys and the Retell token server-side.
6. Replace `YOUR-AUTOMATION-SERVER.example.com` in `demo/index.html` and both
   Retell JSON configuration files with the deployed HTTPS domain. Replace
   `HP4P_RETELL_TOOL_TOKEN` in the Retell URL with the real, randomly generated
   value—not its environment-variable name.
7. Configure Retell's post-call webhook as
   `https://<domain>/api/retell/events?token=<secret>`.
8. Run `npm run seed:kb` once, then `npm run sync:catalog`. Schedule the latter
   at 04:00 Europe/London; it runs the existing WooCommerce scraper then safely
   replaces the Supabase catalogue.

## Behaviour retained

- GPT-4o uses tool calling rather than a fixed script.
- Product, knowledge-base, lead, booking, booking-management and transcript
  operations use Supabase PostgreSQL through the server-only service-role client.
- Browser chat receives `{ reply }`, so the current widget API does not change.
- Retell receives a short-lived web-call access token from the code server.
- The Retell tool endpoint remains token-protected.

## Cutover checklist

1. Chat: product price, sizing question, lead capture and booking.
2. Voice: token minting, each Retell custom tool and post-call transcript.
3. Confirm a booking and lead appear in Supabase.
4. Run one catalog sync and confirm its count is at least 300 before replacing
   the production catalog.
5. Confirm an unauthorized Retell tool/event request returns `403`.
6. Only then change the frontend and Retell configuration, deploy them, and
   disable the matching n8n workflows.

## Deliberately not automatic

The legacy n8n memory analyser, image-vision workflow and outbound HubSpot/SMS
actions are not present in the checked-in n8n workflow export, so this server
does not silently invent their business rules. Add each as a separately tested
TypeScript job before switching it on.
