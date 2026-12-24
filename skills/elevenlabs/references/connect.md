# Connect ElevenLabs

Server address: `https://api.elevenlabs.io/v1/mcp`. The person needs an ElevenLabs account (elevenlabs.io) and must be 18 or older. The sign-in page asks which workspace to use; credits come from that one.

The commands are the same on Mac and Windows. Add the server yourself after they agree, since it changes their agent's settings. The sign-in is theirs: it opens a browser.

| Agent | Add | Sign in |
| --- | --- | --- |
| Claude Code | `claude mcp add --transport http --scope user elevenlabs https://api.elevenlabs.io/v1/mcp` | `claude mcp login elevenlabs`, or type `/mcp`, pick `elevenlabs`, Authenticate |
| Codex | `codex mcp add elevenlabs --url https://api.elevenlabs.io/v1/mcp` | `codex mcp login elevenlabs` |
| OpenCode | `opencode mcp add --global --url https://api.elevenlabs.io/v1/mcp elevenlabs` | `opencode mcp auth elevenlabs` |
| Antigravity CLI | `agy mcp add --type http elevenlabs https://api.elevenlabs.io/v1/mcp` | Run `agy`, type `/mcp`, pick `elevenlabs`, Authenticate, paste the code back |
| Antigravity desktop app | Plugins, Installed, MCP Servers, +, + Custom, paste the server address, Continue, Add. No MCP Servers section? Settings, General, Interface Layout, Software Engineering | Press Authenticate next to it, sign in, paste the code back |

Codex may open the sign-in page as soon as you add the server. If Codex says it cannot register, run `codex mcp login elevenlabs --oauth-client-registration cimd`.

After signing in, start a new session, then check with `account_get_usage`. It costs nothing.

Do not use Gemini CLI: it no longer serves personal Google accounts.

## How far this was checked

On 2026-12-24 on a Mac, the add commands for Codex, OpenCode and Antigravity and the Claude Code one were run into an empty settings folder. **No browser sign-in was completed in any agent, and nothing was run on Windows.** If a sign-in fails, show the person the exact error and check [ElevenLabs' own MCP page](https://elevenlabs.io/docs/eleven-api/resources/mcp-server).

ElevenLabs also publishes its own plugin with extra skills ([install notes](https://github.com/elevenlabs/plugin/blob/main/INSTALL.md)). It is not needed here. Where its instructions differ from our ask-first rule, ours wins.
