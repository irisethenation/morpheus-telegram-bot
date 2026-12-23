# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

Vercel serverless webhook for two Telegram bots of iRise Nation: **Morpheus** (trust delivery, academy, pricing, intake) and **Trinity** (cognitive onboarding). One file does everything: `webhook.js`.

## Architecture

- `webhook.js` exports a single handler. `GET` returns a status JSON; `POST` is the Telegram update.
- Bot selection is by query string: `/api/webhook?bot=morpheus` (default) or `?bot=trinity`. Each bot has its own token, system prompt and command table.
- Slash commands (`/start`, `/trust`, `/academy`, `/pricing`, `/help`, `/assess`, `/pathways`, `/about`) are static Markdown replies from `morpheusCommands` / `trinityCommands`. `/intake` is not implemented yet.
- Any other text goes to `askClaude()`: OpenRouter chat completions with the bot's system prompt, `max_tokens: 600`.
- Replies use Telegram `parse_mode: 'Markdown'` (legacy Markdown, not MarkdownV2): escape `_ * [ ]` in dynamic text.
- `vercel.json` routes `/api/webhook` to `webhook.js`. `package.json` `main` still says `api/webhook.js`; the route is what matters.

## Environment variables

`TELEGRAM_BOT_TOKEN_MORPHEUS`, `TELEGRAM_BOT_TOKEN_TRINITY`, `MORPHEUS_API_KEY` (OpenRouter key). Set in Vercel, never in source or README. Do not read or print `.env*` files.

## Commands

```bash
npm install
npm run dev      # vercel dev
npm run deploy   # vercel --prod
node -e "require('./webhook.js')"   # syntax/require check (no tests exist yet)
```

## Conventions

- Keep the handler returning HTTP 200 to Telegram even on errors, or Telegram retries the update.
- Prices and copy live in the command tables; change them there, nowhere else.
- No test suite yet. When adding one, prefer a plain `node --test` file that calls the exported handler with a fake `req`/`res`.
- Commit messages: conventional prefix (`feat:`, `fix:`, `security:`, `docs:`).

## Claude Code setup in this repo

Installed from [shanraisshan/claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice); vendored docs in `docs/claude-code-best-practice/`.

- `/weather-orchestrator`: Command → Agent → Skill demo (`.claude/commands`, `.claude/agents`, `.claude/skills`). Template for any new workflow.
- `/time-command`, `time-agent-uk`, `time-skill`: the same task as each primitive, for comparison.
- `.mcp.json`: playwright, context7, deepwiki.
- For Claude Code best-practice questions, search `docs/claude-code-best-practice/` first (tips section is in `upstream-README.md`), then the official docs.

## Working style

- Start complex changes in plan mode; keep plans in `reports/`.
- Give yourself a way to verify: run the require check, or hit the handler with a fake update, before reporting done.
- Keep this file under 200 lines; put path-specific rules in `.claude/rules/*.md` with `paths:` frontmatter.
