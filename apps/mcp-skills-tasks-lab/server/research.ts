import type { TaskStore } from "./tasks.ts"

export const DEFAULT_PHASE_MS = 8_000

export type ResearchClock = {
  sleep: (ms: number) => Promise<void>
  phaseMs: number
}

export function defaultClock(phaseMs = DEFAULT_PHASE_MS): ResearchClock {
  return {
    phaseMs,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }
}

export async function runResearchJob(
  store: TaskStore,
  taskId: string,
  clock: ResearchClock,
): Promise<void> {
  if (await sleepCancellable(store, taskId, clock, clock.phaseMs)) return
  if (store.isCancelled(taskId)) return

  store.requireInput(taskId)
  const afterInput = await store.waitForInput(taskId)
  if (afterInput.status === "cancelled") return

  if (await sleepCancellable(store, taskId, clock, clock.phaseMs)) return
  if (store.isCancelled(taskId)) return

  const task = store.get(taskId)
  store.complete(taskId, fakeBrief(task.topic, task.focus ?? "general overview"))
}

async function sleepCancellable(
  store: TaskStore,
  taskId: string,
  clock: ResearchClock,
  ms: number,
): Promise<boolean> {
  const step = Math.max(5, Math.min(50, Math.floor(ms / 4) || 5))
  let left = ms
  while (left > 0) {
    if (store.isCancelled(taskId)) return true
    const slice = Math.min(step, left)
    await clock.sleep(slice)
    left -= slice
  }
  return store.isCancelled(taskId)
}

export function fakeBrief(topic: string, focus: string): string {
  return [
    `# Research brief (fixture)`,
    ``,
    `Topic: ${topic}`,
    `Focus: ${focus}`,
    ``,
    `This lab does not call a model. The job slept, paused for input, then`,
    `assembled this deterministic note so the Tasks state machine is visible.`,
    ``,
    `- Skills over MCP publish a folder of SKILL.md files with SHA-256 digests.`,
    `- Tasks return a handle from tools/call; poll tasks/get; answer input with`,
    `  tasks/update; stop with tasks/cancel.`,
    `- Hosts must not load a skill whose working copy fails size or digest checks.`,
  ].join("\n")
}
