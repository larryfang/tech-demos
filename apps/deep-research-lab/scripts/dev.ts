const PORT = process.env.PORT ?? "8788"

const api = Bun.spawn(["bun", "run", "server/index.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, PORT },
})

await waitFor(`http://127.0.0.1:${PORT}/api/status`)

const vite = Bun.spawn(["bunx", "vite", "--port", "5173", "--host", "127.0.0.1"], {
  stdout: "inherit",
  stderr: "inherit",
  env: process.env,
})

function shutdown() {
  api.kill()
  vite.kill()
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)

const [apiCode, viteCode] = await Promise.all([api.exited, vite.exited])
process.exit(apiCode || viteCode || 0)

async function waitFor(url: string, tries = 80): Promise<void> {
  for (let i = 0; i < tries; i++) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // still booting
    }
    await Bun.sleep(50)
  }
  throw new Error(`API did not start at ${url}`)
}
