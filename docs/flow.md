# AI shots with Google Flow (optional)

Use [flow-mcp](https://github.com/GTAI-1/flow-mcp) when an edit needs a shot the footage does
not have: B-roll, a cutaway, an establishing shot, a product or concept visual, a hook frame or a
thumbnail still. It drives Google Flow in its own Chrome window with the user's Flow credits.

## Check it is available

Call `flow_status`. If the `flow_*` tools are missing, say Flow is not connected and continue the
edit without it. Install only when the user asks, following the flow-mcp README: clone it into the
home folder (not Desktop, Documents or Downloads on a Mac), `npm install && npm run build`,
`npm run login`, then register it in the agent: Claude Code `claude mcp add --scope user flow -- node <path>/dist/index.js`,
Codex `codex mcp add flow -- node <path>/dist/index.js`, Gemini CLI `gemini mcp add flow node <path>/dist/index.js`,
OpenCode: add a local `flow` server with the same command under `mcp` in `opencode.json`.

## Rules

1. **Plan first.** List each requested shot: where it goes in the timeline, length, aspect ratio
   matching the project (usually 9:16), prompt in English, and still or video.
2. **Stills first.** Stills are free. Draw them (`flow_generate` still or `flow_agent_images`),
   show them, and get the look approved before making video.
3. **Credits need approval.** Before any video, extend or restyle, show the shot list with the price
   Flow quotes and the remaining credits from `flow_status`. Spend only after the user says yes.
   Default to 720p or lower unless the user asks for more. Never retry a failed paid shot without asking.
4. **Footage stays local.** Using the creator's frames or photos as Flow references uploads them
   to Google. Ask before sending any.
5. **Bring results into the project.** Download finished clips (`flow_download`, `flow_wait` for long
   jobs) and copy them from `~/flow-mcp-out/<project>/` into the HyperFrames project assets.
   Record each prompt and file in the project's `EDITING.md`. Grade the shots with the rest of the
   footage under [color review](color.md).
6. Keep generated shots short and clearly B-roll. Never fake the creator speaking or real events.
