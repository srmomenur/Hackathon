# Phase 1.5 — Customer Memory + Analyze-Then-Respond (approved, building 2026-07-18)

**Goal:** Melissa remembers every customer across refreshes, sessions and channels — and every reply is informed by an AI-maintained "living customer brief" (stage, sentiment, objections, next-best-action) with **zero added latency** (Option C: async analyzer).

**Demo moment this buys:** chat about a Neo 12kW → close the tab → call on the phone → Melissa continues the conversation. Then refresh and chat again — she still knows.

## Architecture

```
Browser (localStorage visitor_id — survives refresh/close, no forms ever)
   │
   ├─ CHAT: webhook → Load Profile (Convex /getProfile) → brief injected into
   │        Melissa's system context → reply → respond → log →
   │        ANALYZER (gpt-4o-mini, after response sent = 0ms customer latency)
   │        → merged brief JSON → Convex /updateProfile
   │
   └─ VOICE: token webhook → Load Profile → brief passed as Retell dynamic
            variable {{customer_brief}} → call happens →
            Retell call_analyzed webhook → n8n → transcript logged +
            same ANALYZER → /updateProfile
```

## Pieces

1. **Convex `profiles` table**: visitor_id (indexed), name/phone/email (indexed for future cross-device linking), stage, sentiment, brief (JSON string), last_channel, updated_at. HTTP routes `/getProfile` + `/updateProfile` (secret-gated).
2. **Page**: `visitor_id` moves to localStorage (persistent). No identity gate — email/phone only ever captured inside natural moments (booking, PDF quote, callback), never re-asked.
3. **Chat workflow** (59LhwS1sLq4iyhq6): new Load Profile node after webhook; brief appended to system message ("greet returning customers naturally, don't re-ask known details, address open objections; never mention profiles/data"); after the reply is sent + logged: analyzer (gpt-4o-mini via OpenAI credential, JSON mode) merges old brief + new exchange → updateProfile.
4. **Voice workflow** (jhmS8vAdQQwVtTM6): token flow loads profile → `retell_llm_dynamic_variables.customer_brief`; Retell prompt gains a CUSTOMER BRIEF section. New **events webhook** (`/hp4p-retell-events?token=…`) set as the Retell agent webhook: on `call_analyzed` → log transcript to conversations + run analyzer → updateProfile.
5. **Brief schema (analyzer output)**: `{name, phone, email, stage: browsing|researching|comparing|ready_to_buy|support|post_sale, sentiment: positive|neutral|hesitant|frustrated, pool, interests[], objections[], quotes_given[], facts_established[], next_best_action, summary≤60w}` — arrays capped, stale info dropped, nothing invented.

## Honest limits
Same-browser tracking (localStorage): incognito/cleared storage = fresh anonymous visitor until they give phone/email again (industry-standard limit). Cross-device linking activates when phone/email is captured (indexed, ready for PSTN caller-ID matching in Phase 2).
