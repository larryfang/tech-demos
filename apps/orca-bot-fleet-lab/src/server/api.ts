import path from "node:path"
import type { IncomingMessage, ServerResponse } from "node:http"
import type { Plugin } from "vite"
import { parseUnifiedDiff } from "../engine/diff.ts"
import { createHub } from "../engine/runner.ts"
import { worktreeDiff } from "../engine/worktree.ts"
import type { Bot, LineComment } from "../types.ts"
import { pathnameOf, readJson, sendJson, sendSse } from "./http.ts"

function isBot(value: unknown): value is Bot {
  if (!value || typeof value !== "object") return false
  const bot = value as Bot
  return (
    typeof bot.id === "string" &&
    typeof bot.name === "string" &&
    typeof bot.rolePrompt === "string" &&
    typeof bot.modelRoute === "string" &&
    Array.isArray(bot.rules)
  )
}

function commentId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function fleetApiPlugin(options?: {
  dataDir?: string
  env?: NodeJS.ProcessEnv
}): Plugin {
  const dataDir = options?.dataDir ?? path.join(process.cwd(), ".data")
  const hub = createHub(dataDir, options?.env ?? process.env)

  return {
    name: "orca-fleet-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handle(req, res, next)
      })
    },
  }

  async function handle(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ): Promise<void> {
    const url = pathnameOf(req)
    if (!url.startsWith("/api/")) {
      next()
      return
    }

    try {
      await hub.ready()
      const method = req.method ?? "GET"

      if (url === "/api/status" && method === "GET") {
        sendJson(res, 200, {
          agentCmdConfigured: Boolean(hub.agentCmd),
          agentCmdPreview: hub.agentCmd ? "set" : null,
          dataDir: hub.dataDir,
        })
        return
      }

      if (url === "/api/bootstrap" && method === "GET") {
        sendJson(res, 200, {
          status: {
            agentCmdConfigured: Boolean(hub.agentCmd),
            agentCmdPreview: hub.agentCmd ? "set" : null,
            dataDir: hub.dataDir,
          },
          bots: hub.getBots(),
          issues: hub.issues,
          tasks: hub.getTasks(),
          comments: hub.getComments(),
        })
        return
      }

      if (url === "/api/bots" && method === "GET") {
        sendJson(res, 200, hub.getBots())
        return
      }

      if (url === "/api/bots" && method === "PUT") {
        const body = await readJson(req)
        if (!Array.isArray(body) || !body.every(isBot)) {
          sendJson(res, 400, { error: "bots array required" })
          return
        }
        await hub.setBots(body)
        sendJson(res, 200, hub.getBots())
        return
      }

      if (url === "/api/issues" && method === "GET") {
        sendJson(res, 200, hub.issues)
        return
      }

      if (url === "/api/route" && method === "POST") {
        const body = (await readJson(req)) as {
          issueId?: string
          overrideBotId?: string
        }
        if (!body.issueId) {
          sendJson(res, 400, { error: "issueId required" })
          return
        }
        sendJson(
          res,
          200,
          hub.previewRoute(body.issueId, body.overrideBotId || undefined),
        )
        return
      }

      if (url === "/api/tasks" && method === "GET") {
        sendJson(res, 200, hub.getTasks())
        return
      }

      if (url === "/api/tasks" && method === "POST") {
        const body = (await readJson(req)) as {
          issueId?: string
          overrideBotId?: string
        }
        if (!body.issueId) {
          sendJson(res, 400, { error: "issueId required" })
          return
        }
        const task = await hub.dispatch(
          body.issueId,
          body.overrideBotId || undefined,
        )
        sendJson(res, 201, task)
        return
      }

      if (url === "/api/reset" && method === "POST") {
        await hub.reset()
        sendJson(res, 200, { ok: true })
        return
      }

      const eventsMatch = /^\/api\/tasks\/([^/]+)\/events$/.exec(url)
      if (eventsMatch && method === "GET") {
        const taskId = eventsMatch[1]
        const task = hub.getTask(taskId)
        if (!task) {
          sendJson(res, 404, { error: "task not found" })
          return
        }
        const sse = sendSse(res)
        sse.send("snapshot", task)
        const unsub = hub.subscribe(taskId, (event) => {
          sse.send("event", event)
          const latest = hub.getTask(taskId)
          if (latest) sse.send("task", latest)
        })
        req.on("close", () => {
          unsub()
        })
        return
      }

      const diffMatch = /^\/api\/tasks\/([^/]+)\/diff$/.exec(url)
      if (diffMatch && method === "GET") {
        const task = hub.getTask(diffMatch[1])
        if (!task) {
          sendJson(res, 404, { error: "task not found" })
          return
        }
        if (!task.worktreePath || task.status === "cleaned") {
          sendJson(res, 200, { raw: "", files: [] })
          return
        }
        const raw = await worktreeDiff(hub.dataDir, task.id)
        sendJson(res, 200, { raw, files: parseUnifiedDiff(raw) })
        return
      }

      const commentsMatch = /^\/api\/tasks\/([^/]+)\/comments$/.exec(url)
      if (commentsMatch && method === "GET") {
        sendJson(res, 200, hub.getComments(commentsMatch[1]))
        return
      }
      if (commentsMatch && method === "POST") {
        const task = hub.getTask(commentsMatch[1])
        if (!task) {
          sendJson(res, 404, { error: "task not found" })
          return
        }
        const body = (await readJson(req)) as {
          path?: string
          line?: number
          body?: string
        }
        if (!body.path || typeof body.line !== "number" || !body.body?.trim()) {
          sendJson(res, 400, { error: "path, line, and body required" })
          return
        }
        const comment: LineComment = {
          id: commentId(),
          taskId: task.id,
          path: body.path,
          line: body.line,
          body: body.body.trim(),
          createdAt: Date.now(),
        }
        await hub.addComment(comment)
        sendJson(res, 201, comment)
        return
      }

      const taskMatch = /^\/api\/tasks\/([^/]+)$/.exec(url)
      if (taskMatch && method === "GET") {
        const task = hub.getTask(taskMatch[1])
        if (!task) {
          sendJson(res, 404, { error: "task not found" })
          return
        }
        sendJson(res, 200, task)
        return
      }
      if (taskMatch && method === "DELETE") {
        const task = await hub.cleanup(taskMatch[1])
        sendJson(res, 200, task)
        return
      }

      sendJson(res, 404, { error: "not found" })
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "failed",
      })
    }
  }
}
