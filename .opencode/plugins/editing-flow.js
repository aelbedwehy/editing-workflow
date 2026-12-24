// OpenCode has no session-start hook, so this runs once per session, before the first answer.
import { execFile } from "node:child_process"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../..", import.meta.url))

function openWorkflow() {
  const windows = process.platform === "win32"
  const [program, args] = windows
    ? ["cmd.exe", ["/d", "/c", ".\\setup.cmd --session"]]
    : ["bash", ["setup.sh", "--session"]]
  return new Promise(resolve => {
    execFile(program, args, { cwd: root, timeout: 240_000, windowsHide: true }, (error, stdout) => {
      resolve(error ? `Editing Flow could not check for updates: ${error.message}` : stdout.trim())
    })
  })
}

export default {
  id: "editing-flow",
  setup: async ctx => {
    const opened = new Map()
    await ctx.session.hook("context", async event => {
      if (!opened.has(event.sessionID)) opened.set(event.sessionID, openWorkflow())
      const text = await opened.get(event.sessionID)
      if (text) event.system.push({ type: "text", text })
    })
  },
}
