# morpheus-telegram-bot

Vercel serverless webhook for two Telegram bots (Morpheus: sales and trust delivery; Trinity: onboarding), plus the
marketing operation for iRise Nation and iRise Academy.

## Bot

- Entry point: `webhook.js`, routed by `?bot=morpheus|trinity`. LLM calls go through OpenRouter.
- Secrets live in Vercel environment variables only. Never commit tokens, and never paste them into the README.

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
- Voice, narration and voice cloning go through the ElevenLabs MCP server in `.mcp.json` (account
  globalexecutivemarketing@gmail.com). The key comes from the `ELEVENLABS_API_KEY` environment variable or the environment's
  network secret for `api.elevenlabs.io`. Never commit it or ask for it in chat. Audio output goes to
  `marketing/audio/`, which is gitignored.
