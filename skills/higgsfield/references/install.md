# Install Higgsfield

Only after they confirm a paid plan. Claude Code, Codex, OpenCode and Antigravity all run the same program from their shell, so there is nothing to set per agent. Ask before installing.

## Mac

With Homebrew:

```
brew install higgsfield-ai/tap/higgsfield
```

Without it, check `node --version` (if missing, the installer from nodejs.org; the workflow's private Node is not enough), then:

```
npm install -g --allow-scripts=@higgsfield/cli @higgsfield/cli
```

The `--allow-scripts` part matters: without it new npm versions report success and install nothing that runs. If npm says `EACCES`, install into the home folder and use the full path `$HOME/.local/bin/higgsfield`:

```
npm install -g --prefix "$HOME/.local" --allow-scripts=@higgsfield/cli @higgsfield/cli
```

## Windows (PowerShell)

```
winget install OpenJS.NodeJS.LTS
```

Close and reopen PowerShell, then:

```
npm.cmd install -g --allow-scripts=@higgsfield/cli @higgsfield/cli
higgsfield.cmd version
```

Writing `npm.cmd` and `higgsfield.cmd` avoids the "running scripts is disabled" error. If PowerShell shows it for any later `higgsfield` command, add `.cmd` there too.

## Log in

**The person** types this in their own terminal and finishes in the browser:

```
higgsfield auth login
```

Then check: `higgsfield account status`. It shows their e-mail, so report only plan and credits. `No workspace selected`: run `higgsfield workspace unset` for a personal account, or `higgsfield workspace list` and `higgsfield workspace set <id>` for a team.

## Official skills (optional)

For deeper model details. This puts them in the person's own agent folders, not in the workflow, and needs Git and Node 22.20 or newer:

```
npx -y skills@latest add higgsfield-ai/skills --skill higgsfield-generate -a claude-code -a codex -a opencode -a antigravity -g -y
```

On Windows type `npx.cmd`. Our price-and-yes rule still wins over anything they say.

## MCP instead of the command line (not needed)

Higgsfield also hosts `https://mcp.higgsfield.ai/mcp`. Sign-in through it has not been tried from any agent.

| Agent | Add, then sign in |
| --- | --- |
| Claude Code | `claude mcp add --transport http --scope user higgsfield https://mcp.higgsfield.ai/mcp`, then `claude mcp login higgsfield` |
| Codex | `codex mcp add higgsfield --url https://mcp.higgsfield.ai/mcp`, then `codex mcp login higgsfield` |
| OpenCode | `opencode mcp add --global --url https://mcp.higgsfield.ai/mcp higgsfield`, then `opencode mcp auth higgsfield` |
| Antigravity CLI | `agy mcp add --type http higgsfield https://mcp.higgsfield.ai/mcp`, then `/mcp` inside `agy` |

## How far this was checked

On 2026-12-24 on a Mac: price quotes, the npm install with `--allow-scripts` into a test folder and the skills install were run. Login, any paid job, and everything on Windows were not tried.
