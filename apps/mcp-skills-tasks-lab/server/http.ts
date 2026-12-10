import { McpLab } from "./mcp-lab.ts"
import { TaskError } from "./tasks.ts"

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  })
}

export function fail(error: unknown, fallback = 500): Response {
  if (error instanceof TaskError) {
    return json({ error: error.message, code: error.code }, 400)
  }
  const message = error instanceof Error ? error.message : String(error)
  return json({ error: message }, fallback)
}

export async function handleApi(lab: McpLab, request: Request): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method

  try {
    if (method === "GET" && path === "/api/health") {
      return json({ ok: true })
    }
    if (method === "GET" && path === "/api/skills") {
      return json({ skills: await lab.listSkills() })
    }
    if (method === "POST" && path === "/api/skills/tamper") {
      const body = (await request.json()) as { uri?: string }
      if (!body.uri) return json({ error: "uri required" }, 400)
      return json(await lab.tamper(body.uri))
    }
    if (method === "POST" && path === "/api/skills/restore") {
      const body = (await request.json().catch(() => ({}))) as { uri?: string }
      lab.restore(body.uri)
      return json({ skills: await lab.listSkills() })
    }
    if (method === "POST" && path === "/api/research") {
      const body = (await request.json().catch(() => ({}))) as { topic?: string }
      return json(await lab.startResearch(body.topic))
    }
    const taskMatch = path.match(/^\/api\/tasks\/([^/]+)(?:\/(update|cancel))?$/)
    if (taskMatch) {
      const taskId = decodeURIComponent(taskMatch[1] ?? "")
      const action = taskMatch[2]
      if (method === "GET" && !action) return json(await lab.getTask(taskId))
      if (method === "POST" && action === "update") {
        const body = (await request.json()) as { focus?: string }
        if (!body.focus?.trim()) return json({ error: "focus required" }, 400)
        return json(await lab.updateTask(taskId, body.focus.trim()))
      }
      if (method === "POST" && action === "cancel") {
        return json(await lab.cancelTask(taskId))
      }
    }
    return json({ error: "not found" }, 404)
  } catch (error) {
    return fail(error)
  }
}

export async function startApi(lab: McpLab, port = 8787) {
  return Bun.serve({
    port,
    hostname: "127.0.0.1",
    fetch: (request) => handleApi(lab, request),
    error(error) {
      return fail(error)
    },
  })
}

