import {
  DEFAULT_STALL_TIMEOUT_MS,
  DEFAULT_STEP_BUDGET,
  DEFAULT_STEP_DELAY_MS,
  ResearchSession,
} from "../src/engine/orchestrator"
import { isMockMode } from "../src/engine/gemini"
import { SAMPLE_QUESTION } from "../src/engine/corpus"
import type { ResearchEvent } from "../src/engine/types"

const PORT = Number(process.env.PORT ?? 8788)

type Run = {
  id: string
  session: ResearchSession
  buffer: ResearchEvent[]
  listeners: Set<(event: ResearchEvent) => void>
  finished: boolean
}

const runs = new Map<string, Run>()

function send(run: Run, event: ResearchEvent): void {
  run.buffer.push(event)
  if (event.type === "done" || event.type === "error") run.finished = true
  for (const listener of run.listeners) listener(event)
}

function sseResponse(run: Run, request: Request): Response {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      const write = (event: ResearchEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
        } catch {
          // stream already closed
        }
        if (event.type === "done") {
          try {
            controller.close()
          } catch {
            // already closed
          }
        }
      }
      const snapshot = run.buffer.slice()
      const alreadyDone = run.finished
      if (!alreadyDone) run.listeners.add(write)
      for (const event of snapshot) write(event)
      if (alreadyDone) {
        try {
          controller.close()
        } catch {
          // already closed
        }
        return
      }
      const onAbort = () => {
        run.listeners.delete(write)
        try {
          controller.close()
        } catch {
          // already closed
        }
      }
      request.signal.addEventListener("abort", onAbort)
    },
  })
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  })
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status })
}

const server = Bun.serve({
  port: PORT,
  async fetch(request) {
    const url = new URL(request.url)

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(),
      })
    }

    if (url.pathname === "/api/status" && request.method === "GET") {
      return withCors(
        json({
          mock: isMockMode(),
          sampleQuestion: SAMPLE_QUESTION,
          stepBudget: DEFAULT_STEP_BUDGET,
        }),
      )
    }

    if (url.pathname === "/api/runs" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as {
        question?: string
        stepBudget?: number
      }
      const question = body.question?.trim() ?? ""
      const id = crypto.randomUUID()
      const run: Run = {
        id,
        session: undefined as unknown as ResearchSession,
        buffer: [],
        listeners: new Set(),
        finished: false,
      }
      const session = new ResearchSession({
        question,
        stepBudget: body.stepBudget ?? DEFAULT_STEP_BUDGET,
        stallTimeoutMs: DEFAULT_STALL_TIMEOUT_MS,
        stepDelayMs: DEFAULT_STEP_DELAY_MS,
        emit: (event) => send(run, event),
      })
      run.session = session
      runs.set(id, run)
      void session.run()
      return withCors(json({ ok: true, runId: id, mock: session.mock }))
    }

    const streamMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/stream$/)
    if (streamMatch && request.method === "GET") {
      const run = runs.get(streamMatch[1] ?? "")
      if (!run) return withCors(json({ error: "Run not found." }, 404))
      const response = sseResponse(run, request)
      const headers = new Headers(response.headers)
      for (const [key, value] of Object.entries(corsHeaders())) headers.set(key, value)
      return new Response(response.body, { headers })
    }

    const stallMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/stall$/)
    if (stallMatch && request.method === "POST") {
      const run = runs.get(stallMatch[1] ?? "")
      if (!run) return withCors(json({ error: "Run not found." }, 404))
      const body = (await request.json().catch(() => ({}))) as { laneId?: string }
      const laneId = body.laneId?.trim()
      if (!laneId) return withCors(json({ error: "laneId required." }, 400))
      run.session.stall(laneId)
      return withCors(json({ ok: true, laneId }))
    }

    return withCors(json({ error: "Not found." }, 404))
  },
})

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  }
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(corsHeaders())) headers.set(key, value)
  return new Response(response.body, { status: response.status, headers })
}

console.log(`Deep Research Lab API on http://127.0.0.1:${server.port}`)
