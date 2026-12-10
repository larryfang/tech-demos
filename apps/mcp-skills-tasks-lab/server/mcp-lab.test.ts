import { describe, expect, test } from "bun:test"
import { McpLab } from "./mcp-lab.ts"

describe("MCP lab tasks", () => {
  test("research tool returns a task, accepts input, completes", async () => {
    const lab = await McpLab.start({ phaseMs: 20 })
    try {
      const started = await lab.startResearch("MCP")
      expect(started.task.taskId).toBeTruthy()
      expect(["working", "input_required"]).toContain(started.task.status)

      const id = started.task.taskId
      await waitFor(async () => (await lab.getTask(id)).task.status === "input_required")
      const paused = await lab.getTask(id)
      expect(paused.task.status).toBe("input_required")
      expect(paused.task.inputRequests).toBeDefined()

      await lab.updateTask(id, "digest verification")
      await waitFor(async () => (await lab.getTask(id)).task.status === "completed")
      const done = await lab.getTask(id)
      expect(done.task.status).toBe("completed")
      expect(done.timeline.map((event) => event.status)).toContain("input_required")
      expect(JSON.stringify(done.task.result)).toContain("digest verification")
    } finally {
      await lab.close()
    }
  })

  test("research tool is cancellable over tasks/cancel", async () => {
    const lab = await McpLab.start({ phaseMs: 200 })
    try {
      const started = await lab.startResearch("MCP")
      const cancelled = await lab.cancelTask(started.task.taskId)
      expect(cancelled.task.status).toBe("cancelled")
    } finally {
      await lab.close()
    }
  })
})

async function waitFor(pred: () => Promise<boolean>, tries = 50) {
  for (let i = 0; i < tries; i++) {
    if (await pred()) return
    await Bun.sleep(15)
  }
  throw new Error("timed out waiting for MCP task")
}
