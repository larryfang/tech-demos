import { mkdir, readdir, stat } from "node:fs/promises"
import { join, basename } from "node:path"
import { buildArgv, toShellLine } from "./src/lib/argv"
import { overlayPrompt, parseDryRun, redactPreview } from "./src/lib/dry-run"
import { decideRun, fixtureNameFor, statusMode } from "./src/lib/runner"
import { commandFormFields, type JsonSchema } from "./src/lib/schema-form"
import type { CommandSpec, GalleryItem, RunPayload, RuntimeStatus } from "./src/lib/types"
import { commandsFromUsage, findCommand } from "./src/lib/usage"

const PORT = Number(process.env.COCKPIT_PORT ?? 8788)
const ROOT = import.meta.dir
const FIXTURES = join(ROOT, "fixtures")
const GALLERY = join(ROOT, "data", "gallery")
const SCHEMA_FILES: Record<string, string> = {
  generate: "generate.json",
  image: "image.json",
  "agent run": "agent-run.json",
}

await mkdir(GALLERY, { recursive: true })

const usageCache = { text: "", at: 0, fromBinary: false }
let commandCache: CommandSpec[] = []

function runtime() {
  const binaryPath = Bun.which("gemini-api") ?? null
  const hasKey = Boolean(process.env.GEMINI_API_KEY?.trim())
  return { binaryPath, hasKey }
}

async function loadUsage(): Promise<string> {
  const rt = runtime()
  if (rt.binaryPath) {
    try {
      const result = await spawnCli(["--usage"], 15_000)
      if (result.exitCode === 0 && result.stdout.includes('cmd "generate"')) {
        usageCache.text = result.stdout
        usageCache.fromBinary = true
        commandCache = commandsFromUsage(result.stdout)
        return result.stdout
      }
    } catch {
      // fall through to fixture
    }
  }
  const text = await Bun.file(join(FIXTURES, "usage.kdl")).text()
  usageCache.text = text
  usageCache.fromBinary = false
  commandCache = commandsFromUsage(text)
  return text
}

async function ensureCommands(): Promise<CommandSpec[]> {
  if (!commandCache.length) await loadUsage()
  return commandCache
}

async function loadSchema(path: string[]): Promise<JsonSchema | null> {
  const key = path.join(" ")
  const rt = runtime()
  if (rt.binaryPath) {
    try {
      const result = await spawnCli([...path, "--schema"], 20_000)
      if (result.exitCode === 0 && result.stdout.trim().startsWith("{")) {
        return JSON.parse(result.stdout) as JsonSchema
      }
    } catch {
      // fixture
    }
  }
  const file = SCHEMA_FILES[key]
  if (!file) return null
  return (await Bun.file(join(FIXTURES, "schema", file)).json()) as JsonSchema
}

async function versionString(binaryPath: string | null): Promise<string | null> {
  if (!binaryPath) return "fixture / v0.7.0 capture"
  try {
    const result = await spawnCli(["version"], 8_000)
    return result.stdout.trim().split("\n")[0] ?? null
  } catch {
    return null
  }
}

async function spawnCli(
  argv: string[],
  timeoutMs: number,
  extraEnv: Record<string, string> = {},
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const bin = Bun.which("gemini-api")
  if (!bin) throw new Error("gemini-api not on PATH")
  const proc = Bun.spawn([bin, ...argv], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      ...process.env,
      GEMINI_NO_KEYRING: "true",
      ...extraEnv,
    },
  })
  const timer = setTimeout(() => proc.kill(), timeoutMs)
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  clearTimeout(timer)
  return { stdout, stderr, exitCode }
}

async function listGallery(): Promise<GalleryItem[]> {
  const names = await readdir(GALLERY)
  const items: GalleryItem[] = []
  for (const name of names) {
    if (name.startsWith(".")) continue
    const file = join(GALLERY, name)
    const info = await stat(file)
    if (!info.isFile()) continue
    items.push({
      name,
      url: `/api/gallery/${encodeURIComponent(name)}`,
      size: info.size,
      mtime: info.mtime.toISOString(),
    })
  }
  return items.sort((a, b) => b.mtime.localeCompare(a.mtime))
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status })
}

async function handleStatus(): Promise<Response> {
  const rt = runtime()
  const { mode, banner } = statusMode(rt)
  const status: RuntimeStatus = {
    binary: Boolean(rt.binaryPath),
    binaryPath: rt.binaryPath,
    hasKey: rt.hasKey,
    version: await versionString(rt.binaryPath),
    mode,
    banner,
  }
  return json(status)
}

async function handleRun(req: Request): Promise<Response> {
  const payload = (await req.json()) as RunPayload
  const path = Array.isArray(payload.path) ? payload.path.map(String) : []
  const values = payload.values ?? {}
  const commands = await ensureCommands()
  const command = findCommand(commands, path)
  if (!command) return json({ error: "Unknown command" }, 400)

  const schema = command.hasSchema ? await loadSchema(path) : null
  const fields = commandFormFields(command, schema)
  const rt = runtime()
  const decided = decideRun(rt, path, Boolean(payload.live))
  const argv = buildArgv(path, fields, values, {
    dryRun: decided.mode !== "live",
    json: decided.mode !== "live",
  })
  const shell = toShellLine(argv)

  if (decided.mode === "live" && path[0] === "generate") {
    return streamLive(argv, shell, decided.reason)
  }

  if (decided.mode === "live" && path[0] === "image") {
    return runLiveImage(argv, shell, decided.reason)
  }

  if (decided.mode === "fixture") {
    const name = fixtureNameFor(path, values)
    const raw = await Bun.file(join(FIXTURES, "dry-run", `${name}.json`)).text()
    const preview = overlayPrompt(parseDryRun(raw), values)
    return json({
      mode: decided.mode,
      reason: decided.reason,
      argv,
      shell,
      preview: redactPreview(preview),
    })
  }

  const result = await spawnCli(argv, 25_000)
  const preview = redactPreview(parseDryRun(result.stdout, result.stderr))
  return json({
    mode: decided.mode,
    reason: decided.reason,
    argv,
    shell,
    preview,
    output: result.stdout || result.stderr,
    error: result.exitCode === 0 ? undefined : result.stderr || `exit ${result.exitCode}`,
  })
}

async function streamLive(argv: string[], shell: string, reason: string): Promise<Response> {
  const bin = Bun.which("gemini-api")
  if (!bin) return json({ error: "binary missing" }, 500)
  const proc = Bun.spawn([bin, ...argv], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, GEMINI_NO_KEYRING: "true" },
  })
  return new Response(proc.stdout, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Cockpit-Mode": "live",
      "X-Cockpit-Shell": encodeURIComponent(shell),
      "X-Cockpit-Reason": encodeURIComponent(reason),
      "Cache-Control": "no-cache",
    },
  })
}

async function runLiveImage(argv: string[], shell: string, reason: string): Promise<Response> {
  const stamp = new Date().toISOString().replaceAll(":", "").replaceAll(".", "")
  const out = join(GALLERY, `${stamp}.png`)
  const liveArgv = argv.includes("--out") ? argv : [...argv, "--out", out]
  const result = await spawnCli(liveArgv, 180_000)
  const gallery = await listGallery()
  return json({
    mode: "live",
    reason,
    argv: liveArgv,
    shell: toShellLine(liveArgv),
    output: result.stdout || result.stderr,
    gallery,
    error: result.exitCode === 0 ? undefined : result.stderr || `exit ${result.exitCode}`,
  })
}

const server = Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url)
    try {
      if (url.pathname === "/api/status") return handleStatus()
      if (url.pathname === "/api/commands") {
        const commands = await ensureCommands()
        return json({
          fromBinary: usageCache.fromBinary,
          commands: commands.map((c) => ({
            path: c.path,
            name: c.name,
            help: c.help,
            hasSchema: c.hasSchema,
            hasChildren: c.hasChildren,
            aliases: c.aliases,
          })),
        })
      }
      if (url.pathname === "/api/schema") {
        const path = (url.searchParams.get("path") ?? "generate").split("/").filter(Boolean)
        const schema = await loadSchema(path)
        const commands = await ensureCommands()
        const command = findCommand(commands, path)
        if (!command) return json({ error: "Unknown command" }, 404)
        const fields = commandFormFields(command, schema)
        return json({ path, fields, hasSchema: command.hasSchema })
      }
      if (url.pathname === "/api/run" && req.method === "POST") return handleRun(req)
      if (url.pathname === "/api/gallery" && req.method === "GET") {
        return json({ items: await listGallery() })
      }
      if (url.pathname.startsWith("/api/gallery/")) {
        const name = basename(decodeURIComponent(url.pathname.slice("/api/gallery/".length)))
        if (name.includes("..")) return json({ error: "bad path" }, 400)
        const file = Bun.file(join(GALLERY, name))
        if (!(await file.exists())) return json({ error: "not found" }, 404)
        return new Response(file)
      }
      return json({ error: "not found" }, 404)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return json({ error: message }, 500)
    }
  },
})

console.log(`gemini-api cockpit server http://127.0.0.1:${server.port}`)
