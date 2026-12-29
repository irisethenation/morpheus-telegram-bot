# morpheus-telegram-bot

Vercel serverless webhook for two Telegram bots (Morpheus: sales and trust delivery; Trinity: onboarding), plus the
marketing operation for iRise Nation and iRise Academy.

## Bot

- Entry point: `webhook.js`, routed by `?bot=morpheus|trinity`. LLM calls go through OpenRouter.
- Secrets live in Vercel environment variables only. Never commit tokens, and never paste them into the README.

## Voice system (ElevenLabs agents)

- Three Morpheus agents live in the GEM The Agency ElevenLabs workspace: Sales Closer, Receptionist,
  After-sales. Specs are the source of truth: `voice/agents/*.md` (prompts), `voice/agents/agents.json`,
  `voice/tools/tools.json`. Live ids and talk links: `voice/ids.json`. Re-sync with
  `node voice/scripts/provision.mjs`; never edit prompts only in the dashboard.
- The agents call `api/voice-tools.js` (route `/api/voice-tools`) with the `x-morpheus-tool-key` header.
  The key lives in the gitignored `.env` and in Vercel as `MORPHEUS_TOOL_KEY`; never commit it.
- Tables: `supabase/voice-schema.sql`. Multi-tenant through `client_slug` and dynamic variables.
- Control Desk: `/admin` (`admin/index.html` + `api/voice-admin.js`), gated by `MORPHEUS_ADMIN_KEY`; it edits
  prompt, first message, model, client variables, voice and knowledge on the three agents. Mirror prompt
  changes made there back into `voice/agents/*.md` so provisioning does not overwrite them.
- Runbook: `voice/README.md`. Demo scenes: `voice/SHOWCASE.md`. Outbound demo: `voice/scripts/call.mjs`
  or `/call` in the Morpheus Telegram bot (operator only).
- Payment is only by Stripe link; card details, firm prices without a quote, and guarantees are
  blocked by prompt and guardrail. Keep that when editing prompts.

## Marketing stack

- Front door: the `irise-marketing` skill (`.claude/skills/irise-marketing/SKILL.md`). It routes work through the
  installed agents (marketing, small-business, brand-voice, canva, creative-claw, vidiq, remotion, Higgsfield,
  Kling, Runway) and the Blotato skills below.
- Blotato writing skills, vendored from `Blotato-Inc/blotato-skills` (MIT) with paths moved to `marketing/`:
  `brand-brief`, `content-coach`, `post-writer`, `post-grader`, `post-scheduler`, `repurpose`, `viral-hooks`.
- `marketing/brand-brief.md` is the single source of truth for offer, customer, CTA, wedge and voice. Read it before
  writing any copy. Fields marked TBD need the operator's words.
- Weekly plans go in `marketing/calendar/<monday>.md`; finished or unscheduled posts in `marketing/outbox/`.
- Scheduling goes through the Blotato MCP connector declared in `.mcp.json` (OAuth; run `/mcp` and authenticate).
  Nothing is scheduled or published without an explicit yes in the conversation.
- Voice, narration and voice cloning go through ElevenLabs' hosted MCP server declared in `.mcp.json` (OAuth sign-in
  as globalexecutivemarketing@gmail.com; run `/mcp` and authenticate). The 14 ElevenLabs skills live in
  `.agents/skills/` and are symlinked into `.claude/skills/`. An SDK key, only for code, lives in the gitignored
  `.env` as `ELEVENLABS_API_KEY`. Never commit it or ask for it in chat. Audio output goes to `marketing/audio/`,
  which is gitignored.
