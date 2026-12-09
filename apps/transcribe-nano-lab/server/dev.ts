const root = joinDir()

function joinDir(): string {
  return new URL("..", import.meta.url).pathname
}

const api = Bun.spawn(["bun", `${root}/server/index.ts`], {
  stdout: "inherit",
  stderr: "inherit",
  cwd: root,
  env: { ...process.env, PORT: process.env.PORT ?? "8787" },
})

const ui = Bun.spawn(["bunx", "vite", "--host", "127.0.0.1", "--port", "5173"], {
  stdout: "inherit",
  stderr: "inherit",
  cwd: root,
})

console.log("Transcribe Nano Lab")
console.log("  UI  http://127.0.0.1:5173")
console.log("  API http://127.0.0.1:8787")

function shutdown() {
  api.kill()
  ui.kill()
  process.exit(0)
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)

const [apiCode, uiCode] = await Promise.all([api.exited, ui.exited])
if (apiCode !== 0 || uiCode !== 0) {
  process.exit(apiCode || uiCode)
}
