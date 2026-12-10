import { describe, expect, test } from "bun:test"
import { legalTransition, TaskError, TaskStore } from "./tasks.ts"
import { defaultClock, fakeBrief, runResearchJob } from "./research.ts"

describe("legalTransition", () => {
  test("working can move to input_required", () => {
    expect(legalTransition("working", "input_required", "tick")).toBe(true)
  })
  test("input_required plus update returns to working", () => {
    expect(legalTransition("input_required", "working", "input")).toBe(true)
  })
  test("working can complete or cancel", () => {
    expect(legalTransition("working", "completed", "complete")).toBe(true)
    expect(legalTransition("working", "cancelled", "cancel")).toBe(true)
  })
  test("terminal states do not move", () => {
    expect(legalTransition("completed", "cancelled", "cancel")).toBe(false)
    expect(legalTransition("cancelled", "working", "tick")).toBe(false)
  })
})

describe("TaskStore", () => {
  test("create → input_required → update → complete", () => {
    const store = new TaskStore()
    const task = store.create("Skills")
    expect(task.status).toBe("working")
    store.requireInput(task.taskId)
    expect(store.get(task.taskId).status).toBe("input_required")
    expect(store.get(task.taskId).inputRequests?.focus?.method).toBe("elicitation/create")
    store.update(task.taskId, {
      focus: { action: "accept", content: { focus: "digests" } },
    })
    expect(store.get(task.taskId).status).toBe("working")
    expect(store.get(task.taskId).focus).toBe("digests")
    store.complete(task.taskId, fakeBrief("Skills", "digests"))
    const done = store.get(task.taskId)
    expect(done.status).toBe("completed")
    expect(done.timeline.map((event) => event.status)).toEqual([
      "working",
      "input_required",
      "working",
      "completed",
    ])
  })

  test("cancel from working", () => {
    const store = new TaskStore()
    const task = store.create("Skills")
    store.cancel(task.taskId)
    expect(store.get(task.taskId).status).toBe("cancelled")
    expect(() => store.requireInput(task.taskId)).toThrow(TaskError)
  })

  test("cancel from input_required unblocks waiters", async () => {
    const store = new TaskStore()
    const task = store.create("Skills")
    store.requireInput(task.taskId)
    const waiting = store.waitForInput(task.taskId)
    store.cancel(task.taskId)
    const after = await waiting
    expect(after.status).toBe("cancelled")
  })
})

describe("runResearchJob", () => {
  test("full path with injected clock", async () => {
    const store = new TaskStore()
    const task = store.create("MCP")
    const job = runResearchJob(store, task.taskId, defaultClock(20))
    await waitFor(() => store.get(task.taskId).status === "input_required")
    store.update(task.taskId, {
      focus: { action: "accept", content: { focus: "tasks" } },
    })
    await job
    expect(store.get(task.taskId).status).toBe("completed")
    const text = (store.get(task.taskId).result as { content: { text: string }[] })
      .content[0]?.text
    expect(text).toContain("Focus: tasks")
  })

  test("cancel during first working phase", async () => {
    const store = new TaskStore()
    const task = store.create("MCP")
    const job = runResearchJob(store, task.taskId, defaultClock(80))
    await Bun.sleep(10)
    store.cancel(task.taskId)
    await job
    expect(store.get(task.taskId).status).toBe("cancelled")
  })
})

async function waitFor(pred: () => boolean, tries = 40) {
  for (let i = 0; i < tries; i++) {
    if (pred()) return
    await Bun.sleep(10)
  }
  throw new Error("timed out waiting for task state")
}
