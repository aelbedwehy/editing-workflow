# Install flow-mcp

The authors' guide is [GETTING-STARTED.md](https://github.com/GTAI-1/flow-mcp/blob/main/GETTING-STARTED.md). Read it if a step here no longer matches.

It needs Google Chrome, Node 22 or newer, Git and a Google account. Ask before installing each thing. Put the folder in the home folder: on a Mac not in Desktop, Documents or Downloads (the app may be refused access), on Windows not in a OneDrive folder.

Setup gives the workflow its own private Node and FFmpeg, which other programs may not see. So first run `node --version` and `git --version`, and install only what is missing.

## Mac

Missing Node: the installer from nodejs.org. Missing Git: `xcode-select --install`. Then:

```
cd ~
git clone https://github.com/GTAI-1/flow-mcp.git
cd flow-mcp
npm install
npm run build
npm run login
```

## Windows (PowerShell)

Install only what is missing, then close and reopen PowerShell:

```
winget install OpenJS.NodeJS.LTS
winget install Git.Git
winget install Google.Chrome
```

```
cd $HOME
git clone https://github.com/GTAI-1/flow-mcp.git
cd flow-mcp
npm.cmd install
npm.cmd run build
npm.cmd run login
```

Writing `npm.cmd` avoids the "running scripts is disabled" error.

## Sign in

`npm run login` opens a separate Chrome window. **The person** signs in to Google there, opens or creates a Flow project, and leaves the window open. You never see or type the password.

## Connect to the agent

Use the full path. `$HOME` works in a Mac terminal and in PowerShell. In any other Windows shell write the real path, such as `C:/Users/<you>/flow-mcp/dist/index.js`.

| Agent | Command |
| --- | --- |
| Claude Code | `claude mcp add --scope user flow -- node "$HOME/flow-mcp/dist/index.js"` |
| Codex | `codex mcp add flow -- node "$HOME/flow-mcp/dist/index.js"` |
| OpenCode | `opencode mcp add --global flow -- node "$HOME/flow-mcp/dist/index.js"` |
| Antigravity CLI | `agy mcp add flow node "$HOME/flow-mcp/dist/index.js"` |

In the Antigravity desktop app instead: Plugins, Installed, MCP Servers, Copy Config File Path, then open that file and add this beside what is there. No MCP Servers section? Settings, General, Interface Layout, Software Engineering. In Antigravity IDE the file opens from the agent panel's menu: MCP Servers, Manage MCP Servers, View raw config.

```json
{ "mcpServers": { "flow": { "command": "node", "args": ["<full path>/flow-mcp/dist/index.js"] } } }
```

Then quit the agent completely, open it again, and call `flow_status`. If the tool does not appear, the app may not find Node: put the output of `which node` (Windows `where.exe node`) in place of `node`.

## Update

In the `flow-mcp` folder: `git pull`, `npm install`, `npm run build`, then restart the agent.

## How far this was checked

On 2026-12-24 on a Mac, the four command-line add commands were run into an empty settings folder and wrote the server. The install and sign-in steps follow the authors' guide and were not repeated. The authors say Windows has not been run on a real PC, and neither the Windows steps nor the Antigravity desktop app were tried here.
