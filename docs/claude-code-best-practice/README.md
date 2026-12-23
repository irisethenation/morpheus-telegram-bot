# Claude Code Best Practice (vendored reference)

Source: https://github.com/shanraisshan/claude-code-best-practice
Upstream commit: `1e4fd2a32ce7551261d559ae39fe5c0e787daeb9` (MIT, see [LICENSE](LICENSE))

This folder vendors the markdown of the reference repo so Claude can read it
offline from inside this project. Images and GIFs are not copied; links to
`!/...` and `assets/` resolve only upstream.

| Folder | Contents |
|--------|----------|
| [upstream-README.md](upstream-README.md) | Concepts table, Hot features, development workflows, and the **Tips and Tricks** section (Boris Cherny and the Claude Code team) |
| [best-practice/](best-practice/) | Subagents, commands, skills, settings, memory, MCP, CLI flags, power-ups |
| [tips/](tips/) | Dated tip threads from Boris Cherny and Thariq Shihipar |
| [reports/](reports/) | Deep-dives: agent memory, global vs project settings, advanced tool use, harness design, usage limits |
| [implementation/](implementation/) | Worked implementations: agent teams, scheduled tasks, goal, commands, skills, subagents |

What was installed into this project from the reference repo:

- `.claude/commands/weather-orchestrator.md` → `.claude/agents/weather-agent.md` → `.claude/skills/weather-fetcher` and `weather-svg-creator`: the Command → Agent → Skill demo. Run `/weather-orchestrator`.
- `.claude/commands/time-command.md`, `.claude/agents/time-agent.md`, `.claude/skills/time-skill`: the same task as a command, an agent and a skill, to compare the three primitives (adapted to Europe/London).
- `.mcp.json`: playwright, context7, deepwiki (started on demand with npx).
- `orchestration-workflow/`: flow diagram and sample outputs of the demo.
- `.claude/settings.json`: upstream ships permission allow/ask lists, autocompact at 80 percent and `enableAllProjectMcpServers`. Copy `upstream .claude/settings.json` and trim it to this project if you want the same.

Not installed: the sound-notification hooks (`.claude/hooks/`, 7 MB of audio, needs a local audio player) and the presentation agents, which are specific to the upstream repo. See https://github.com/shanraisshan/claude-code-hooks to add the hooks.

To refresh: clone upstream and copy `best-practice/*.md`, `tips/*.md`, `reports/*.md`, `implementation/*.md` and `README.md` over this folder, then update the commit above.
