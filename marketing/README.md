# Marketing

This folder is the working area for the Blotato marketing skills and the `irise-marketing` orchestrator in
`.claude/skills/`.

| Path | What goes here |
| --- | --- |
| `brand-brief.md` | The brand brief every skill reads first. Keep it current. |
| `calendar/YYYY-MM-DD.md` | One weekly plan per file, named by the week's Monday. |
| `outbox/YYYY-MM-DD-<platform>-<slug>.md` | Graded posts waiting to be scheduled, or a record of what was scheduled. |

## One-time setup

1. **Blotato account and social accounts.** Sign up at https://blotato.com, connect the platforms you post to
   (Instagram needs a Business or Creator account; Facebook needs a Page).
2. **Connect the Blotato MCP.** `.mcp.json` already declares it. In Claude Code run `/mcp`, choose
   `blotato > Authenticate`, approve in the browser, then restart Claude Code. MCP access needs a paid Blotato plan.
   In the claude.ai web app or Cowork, add it under Customize > Connectors with URL `https://mcp.blotato.com/mcp`.
3. **Connect ElevenLabs** (account: globalexecutivemarketing@gmail.com, GEM The Agency, Pro plan). Two parts:
   - **MCP server (sign-in, no key).** `.mcp.json` declares ElevenLabs' hosted MCP server
     (`https://api.us.elevenlabs.io/v1/mcp`). In Claude Code run `/mcp`, choose `elevenlabs > Authenticate`, and
     approve in the browser as that account. Or install the official plugin first:
     `claude plugin marketplace add elevenlabs/plugin`, `claude plugin install elevenlabs@elevenlabs`,
     `claude mcp login plugin:elevenlabs:elevenlabs`. In claude.ai or Cowork, add it under Customize > Connectors.
   - **SDK key (only for code, e.g. voice replies in `webhook.js`).** `npx -y @elevenlabs/cli@latest onboard init`
     writes a gitignored `.env`; paste the key from Settings > API Keys after `ELEVENLABS_API_KEY=` there, never in
     chat, then `npx -y @elevenlabs/cli@latest onboard check --env-path .env`.
   - **Skills.** `npx skills add elevenlabs/skills` installed 14 ElevenLabs skills into `.agents/skills/`, symlinked
     into `.claude/skills/`: text-to-speech, speech-to-text, voice-changer, voice-isolator, sound-effects, music,
     dubbing, agents, realtime, speech-engine, onboarding, setup-api-key, migration, update-skills-from-changelog.
   - Generated audio goes to `marketing/audio/` (gitignored). Say `narrate this script in the Morpheus voice` or
     `clone my voice from marketing/audio/sample.mp3`.
4. **Fill the TBD fields** in `brand-brief.md`: your wedge sentence, three stories, and your social handles.

## Daily use

Say any of these in Claude Code from this repo:

- `plan my week` (orchestrator builds the calendar from the brief)
- `write a LinkedIn post about Part 8 applications` (post-writer, graded to 8+)
- `grade this post` followed by a paste (post-grader)
- `repurpose this` followed by a transcript or article (3 LinkedIn, 5 X threads, 2 scripts)
- `schedule this to Instagram` (post-scheduler, asks for a yes first)
- `help me post something` (content-coach, for when you don't know what to post)

Without Blotato connected, every flow still runs and drops the finished post in `outbox/` for manual posting.
