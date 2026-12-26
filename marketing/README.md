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
3. **Connect ElevenLabs** (account: globalexecutivemarketing@gmail.com). `.mcp.json` runs the official `elevenlabs-mcp`
   server through `uvx` and reads the key from the `ELEVENLABS_API_KEY` environment variable, never from the repo.
   - Sign in at https://elevenlabs.io with that account, open Settings > API Keys, create a key named `claude-code`.
   - Locally: put `ELEVENLABS_API_KEY=...` in your shell profile or a `.env` you load before starting Claude Code
     (`.env` is gitignored). `uv` must be installed (https://docs.astral.sh/uv/).
   - Cloud sessions: the key is stored as a network secret for `api.elevenlabs.io` on this repo's environment, so
     sessions can call the API without the key ever appearing in chat or files.
   - Generated audio is written to `marketing/audio/` (gitignored). Say `narrate this script in the Morpheus voice`
     or `clone my voice from marketing/audio/sample.mp3`.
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
