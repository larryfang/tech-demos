import { mkdir, rm } from "node:fs/promises"
import { join } from "node:path"
import { publicSamples } from "./catalog"
import { probeAudioDuration } from "./duration"
import { probeEngines, readProbeEnv, resolveEngine, runEngine } from "./engines"
import { sha256File } from "./hash"

const ROOT = join(import.meta.dir, "..")
const PORT = Number(process.env.PORT ?? 8787)
const MAX_BYTES = 25 * 1024 * 1024

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status })
}

function errorResponse(error: unknown, status = 400): Response {
  const message = error instanceof Error ? error.message : String(error)
  return json({ error: message }, status)
}

async function handleTranscribe(request: Request): Promise<Response> {
  const form = await request.formData()
  const requested = String(form.get("engine") ?? "fixture")
  const sampleId = String(form.get("sampleId") ?? "") || undefined
  const file = form.get("file")

  const env = readProbeEnv()
  const statuses = probeEngines(env)
  let engine
  try {
    engine = resolveEngine(requested, statuses)
  } catch (error) {
    return errorResponse(error, 409)
  }

  const tmpDir = join(ROOT, ".tmp-uploads")
  await mkdir(tmpDir, { recursive: true })
  const stamp = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  let filePath: string
  let filename: string

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) {
      return errorResponse(`File exceeds ${MAX_BYTES} bytes.`, 413)
    }
    filename = file.name || "audio.wav"
    filePath = join(tmpDir, `${stamp}-${filename.replace(/[^\w.-]+/g, "_")}`)
    await Bun.write(filePath, file)
  } else if (sampleId) {
    filename = `${sampleId}.wav`
    filePath = join(ROOT, "public/samples", filename)
    if (!(await Bun.file(filePath).exists())) {
      return errorResponse(`Unknown sample "${sampleId}".`)
    }
  } else {
    return errorResponse("Upload a wav/mp3/m4a file, or pick a bundled sample.")
  }

  try {
    const sha256 = await sha256File(filePath)
    const durationSec = await probeAudioDuration(filePath)
    const result = await runEngine(
      engine,
      { filePath, filename, sampleId, sha256, durationSec },
      env,
    )
    return json(result)
  } catch (error) {
    return errorResponse(error, 500)
  } finally {
    if (file instanceof File && file.size > 0) {
      await rm(filePath, { force: true })
    }
  }
}

const server = Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(request) {
    const url = new URL(request.url)
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "content-type",
        },
      })
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ ok: true })
    }
    if (request.method === "GET" && url.pathname === "/api/engines") {
      return json({ engines: probeEngines(readProbeEnv()) })
    }
    if (request.method === "GET" && url.pathname === "/api/samples") {
      return json({ samples: publicSamples() })
    }
    if (request.method === "POST" && url.pathname === "/api/transcribe") {
      return handleTranscribe(request)
    }

    return json({ error: "Not found" }, 404)
  },
})

console.log(`Transcribe Nano Lab API http://127.0.0.1:${server.port}`)
