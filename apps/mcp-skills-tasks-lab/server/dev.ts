import { startApi } from "./http.ts"
import { McpLab } from "./mcp-lab.ts"

const API_PORT = Number(process.env.LAB_API_PORT ?? 8787)
const UI_PORT = Number(process.env.LAB_UI_PORT ?? 5173)
const phaseMs = process.env.RESEARCH_PHASE_MS
  ? Number(process.env.RESEARCH_PHASE_MS)
  : undefined

const lab = await McpLab.start({ phaseMs })
const api = await startApi(lab, API_PORT)

const vite = Bun.spawn({
  cmd: ["bun", "x", "vite", "--host", "127.0.0.1", "--port", String(UI_PORT)],
  cwd: joinDir(".."),
  stdout: "inherit",
  stderr: "inherit",
  env: {
    ...process.env,
    LAB_API_PORT: String(API_PORT),
  },
})

console.log(`API  http://127.0.0.1:${API_PORT}`)
console.log(`UI   http://127.0.0.1:${UI_PORT}`)

async function shutdown() {
  vite.kill()
  api.stop(true)
  await lab.close()
}

process.on("SIGINT", () => {
  void shutdown().then(() => process.exit(0))
})
process.on("SIGTERM", () => {
  void shutdown().then(() => process.exit(0))
})

const viteExit = await vite.exited
await shutdown()
process.exit(viteExit)

function joinDir(rel: string) {
  return new URL(rel, import.meta.url).pathname
}
