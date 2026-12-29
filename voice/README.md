# Morpheus Voice: the step-by-step system

Morpheus answers and makes phone calls for GEM The Agency's clients: construction firms first, any
service vertical after. Three agents, one tool endpoint, one database, one operator channel.

| Agent | Direction | Ends in |
| --- | --- | --- |
| Sales Closer | outbound to a lead, or inbound from an advert | booked site visit with confirmation email, or a prepaid deposit by secure link, or a logged lead with the blocker |
| Receptionist | inbound main line | booking looked up / moved / made, urgent callout deposit, tenant report or message logged |
| After-sales | outbound 2 to 5 days after a job | satisfaction score, issue capture, review link, next-job quote visit booked |

Source of the plan: your brief, your two existing agents' prompts (services, pricing rules, Hormozi
and Miner sales method, GDPR disclosure), and the Short "Turn Claude into a $2K/month AI business"
(Bruno Souza Marketing). YouTube refused to serve the Short's transcript to this environment, so the
sequence below follows its title and your brief: build the agent once, run it per client on a
monthly retainer, and showcase it with recorded demo calls.

Sequencing: Foundation, Structure, Leverage, Execution.

## Foundation (one-time, 1 hour)

1. **ElevenLabs workspace.** Already done in `globalexecutivemarketing@gmail.com`: 7 webhook tools,
   3 agents, 3 simulation tests, the `morpheus_tool_key` secret. Ids are in `voice/ids.json`.
   Re-sync any time from the specs with `node voice/scripts/provision.mjs`.
2. **Tool endpoint.** `api/voice-tools.js` is deployed with the bot at
   `https://morpheus-telegram-bot.vercel.app/api/voice-tools`. In Vercel, set:
   - `MORPHEUS_TOOL_KEY`: copy the value from the repo's gitignored `.env` (it was generated here and
     stored in ElevenLabs as the secret the tools send). The endpoint rejects calls without it.
   - `ELEVENLABS_API_KEY`: lets the endpoint verify the `conversation_id` each call carries, and
     powers the Telegram `/call` command.
   - `OPERATOR_TELEGRAM_CHAT_ID`: your Telegram user id. Every booking, lead, deposit and after-sales
     note is pushed to you by the Morpheus bot. Send `/whoami` to the bot to get the id.
   - `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`: confirmation and payment-link emails.
   - `STRIPE_SECRET_KEY`, `PUBLIC_BASE_URL`: prepaid bookings (Stripe Checkout, GBP).
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: persistent bookings, leads, payments.
   Without Supabase the endpoint runs in demo mode (in-memory). Without Brevo or Stripe it still
   books and logs, and tells the agent the email or link is pending so the agent says so honestly.
3. **Database.** Run `supabase/voice-schema.sql` in the Supabase SQL editor. It seeds the `gem`
   tenant.
4. **Telephony.** In ElevenLabs: Phone numbers, Import from Twilio (the Twilio secrets are already in
   the workspace). Assign the Receptionist to the number for inbound. Put the number's id in
   `MORPHEUS_PHONE_NUMBER_ID` (Vercel and `.env`). Outbound calls need this.

## Control Desk (change voice, instructions, information without the dashboard)

`https://morpheus-telegram-bot.vercel.app/admin` is the Morpheus Control Desk. Sign in with the
`MORPHEUS_ADMIN_KEY` you set in Vercel (a generated value is in the repo's gitignored `.env`). Per agent it lets you:

- edit the first message and system prompt, choose the model and temperature;
- change the client information (`client_name`, `services`, `service_area`, `deposit_gbp`, and any new variable);
- pick a voice from the workspace, preview a line, set stability, speed and similarity;
- add or detach knowledge documents (prices, FAQs, policies) attached to that agent only;
- run the attached tests and read recent calls with their summaries and transcripts.

Changes go live on the next call. The desk edits only the three Morpheus agents it knows from
`voice/ids.json` and uses the server-side ElevenLabs key, so no key ever reaches the browser.
The ElevenLabs dashboard links in `voice/ids.json` remain the full-featured alternative.

## Structure (per client, 20 minutes)

5. **Onboard a client** by inserting a row in `clients` (slug, spoken name, services, area, deposit).
   The agents are multi-tenant through dynamic variables: `client_name`, `client_slug`, `services`,
   `service_area`, `deposit_gbp`. Pass them per call (`call.mjs --client thames-build`) or set them
   on a duplicated agent for a dedicated inbound number. Nothing in the prompts is GEM-specific
   except the "built by GEM The Agency" line.
6. **Tests before traffic.** `voice/ids.json` lists one simulation test per agent. Run them in the
   ElevenLabs dashboard (Agent, Tests) or with the MCP `agents_run_tests` after any prompt change.
   Ship only on green. For a live client, branch the agent, test the branch, then merge.

## Leverage (the showcase)

7. **Demo calls.** `voice/SHOWCASE.md` has three scripted scenes. Place them with
   `node voice/scripts/call.mjs sales +44...`, or from Telegram with `/call +44...`. Record the
   screen with the ElevenLabs conversation view open: the tool calls, the booking reference and the
   email appear live.
8. **Content.** Every recorded call is raw material for the marketing stack: `repurpose` turns the
   transcript into posts, `creative-claw` or ContentSkills cuts the reel, `post-scheduler` ships it
   through Blotato. The brand brief in `marketing/brand-brief.md` governs the copy.

## Execution (daily)

9. **Inbound** rings the Receptionist. **Leads** from ads, forms or the Telegram bot are called by
   the Sales Closer within five minutes (`/call` or a scheduled batch). **Completed jobs** get the
   After-sales call two to five days later. Everything lands in Supabase and in your Telegram.
10. **Review weekly**: the agents' post-call analysis (outcome, blocker, satisfaction) in the
    ElevenLabs dashboard, and `marketing:performance-report` for the content side.

## Files

| Path | What |
| --- | --- |
| `voice/agents/*.md` | The three system prompts (source of truth, pushed by `provision.mjs`) |
| `voice/agents/agents.json` | First messages, voice, LLM, evaluation criteria, data collection |
| `voice/tools/tools.json` | The seven webhook tools and their schemas |
| `voice/ids.json` | Live ids in the ElevenLabs workspace, talk links, test ids |
| `voice/scripts/provision.mjs` | Create or re-sync tools and agents from the specs |
| `voice/scripts/call.mjs` | Place an outbound demo call |
| `api/voice-tools.js` | The endpoint the agents call |
| `supabase/voice-schema.sql` | Tables and the demo tenant |
| `voice/SHOWCASE.md` | The three demo scenes and the recording plan |

## Safety rules built in

- Payment only by secure link; card details are blocked by a guardrail and the prompt.
- No firm prices without a written quote; no guarantees; AI disclosed when asked.
- Gas, carbon monoxide, fire: emergency services first.
- Prompt-injection and focus guardrails on; every call summarised and scored after it ends.
