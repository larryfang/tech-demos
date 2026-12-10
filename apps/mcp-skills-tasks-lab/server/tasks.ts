export const TASK_STATUSES = [
  "working",
  "input_required",
  "completed",
  "cancelled",
  "failed",
] as const

export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TERMINAL: ReadonlySet<TaskStatus> = new Set([
  "completed",
  "cancelled",
  "failed",
])

export type TimelineEvent = {
  at: string
  status: TaskStatus
  message: string
}

export type InputRequestMap = Record<
  string,
  {
    method: string
    params: Record<string, unknown>
  }
>

export type InputResponseMap = Record<
  string,
  {
    action?: string
    content?: Record<string, unknown>
  }
>

export type LabTask = {
  taskId: string
  status: TaskStatus
  statusMessage: string
  createdAt: string
  lastUpdatedAt: string
  ttlMs: number | null
  pollIntervalMs: number
  inputRequests?: InputRequestMap
  result?: Record<string, unknown>
  error?: Record<string, unknown>
  timeline: TimelineEvent[]
  topic: string
  focus?: string
  cancelRequested: boolean
}

export type WireTask = {
  resultType: "task" | "complete"
  taskId: string
  status: TaskStatus
  statusMessage: string
  createdAt: string
  lastUpdatedAt: string
  ttlMs: number | null
  pollIntervalMs: number
  inputRequests?: InputRequestMap
  result?: Record<string, unknown>
  error?: Record<string, unknown>
}

export type TaskStoreOptions = {
  now?: () => Date
  ttlMs?: number | null
  pollIntervalMs?: number
}

export class TaskError extends Error {
  readonly code: number
  constructor(code: number, message: string) {
    super(message)
    this.name = "TaskError"
    this.code = code
  }
}

const FOCUS_REQUEST: InputRequestMap = {
  focus: {
    method: "elicitation/create",
    params: {
      mode: "form",
      message: "Which focus area should the research brief emphasize?",
      requestedSchema: {
        type: "object",
        properties: {
          focus: {
            type: "string",
            description: "Short focus for the fake brief",
          },
        },
        required: ["focus"],
      },
    },
  },
}

export class TaskStore {
  private readonly tasks = new Map<string, LabTask>()
  private readonly waiters = new Map<string, () => void>()
  private readonly now: () => Date
  private readonly ttlMs: number | null
  private readonly pollIntervalMs: number
  private seq = 0

  constructor(options: TaskStoreOptions = {}) {
    this.now = options.now ?? (() => new Date())
    this.ttlMs = options.ttlMs ?? 3_600_000
    this.pollIntervalMs = options.pollIntervalMs ?? 400
  }

  create(topic: string): LabTask {
    const at = this.iso()
    const task: LabTask = {
      taskId: `task_${++this.seq}_${crypto.randomUUID()}`,
      status: "working",
      statusMessage: "Searching sources…",
      createdAt: at,
      lastUpdatedAt: at,
      ttlMs: this.ttlMs,
      pollIntervalMs: this.pollIntervalMs,
      timeline: [],
      topic,
      cancelRequested: false,
    }
    this.push(task, "working", task.statusMessage)
    this.tasks.set(task.taskId, task)
    return task
  }

  get(taskId: string): LabTask {
    const task = this.tasks.get(taskId)
    if (!task) throw new TaskError(-32602, `Unknown task ${taskId}`)
    return task
  }

  list(): LabTask[] {
    return [...this.tasks.values()]
  }

  requireInput(taskId: string): LabTask {
    const task = this.get(taskId)
    this.assertLive(task)
    task.inputRequests = structuredClone(FOCUS_REQUEST)
    this.transition(task, "input_required", "Need a focus for the brief")
    return task
  }

  update(taskId: string, inputResponses: InputResponseMap): LabTask {
    const task = this.get(taskId)
    if (task.status !== "input_required") {
      throw new TaskError(-32602, `Task ${taskId} is not waiting for input`)
    }
    const focus = readFocus(inputResponses)
    if (!focus) {
      throw new TaskError(-32602, "Missing accept content for key focus")
    }
    task.focus = focus
    task.inputRequests = undefined
    this.transition(task, "working", `Drafting brief for “${focus}”…`)
    this.waiters.get(taskId)?.()
    this.waiters.delete(taskId)
    return task
  }

  cancel(taskId: string): LabTask {
    const task = this.get(taskId)
    if (TERMINAL.has(task.status)) {
      throw new TaskError(-32602, `Task ${taskId} is already ${task.status}`)
    }
    task.cancelRequested = true
    this.transition(task, "cancelled", "Cancelled by client")
    this.waiters.get(taskId)?.()
    this.waiters.delete(taskId)
    return task
  }

  complete(taskId: string, brief: string): LabTask {
    const task = this.get(taskId)
    this.assertLive(task)
    task.result = {
      content: [{ type: "text", text: brief }],
      isError: false,
    }
    this.transition(task, "completed", "Research brief ready")
    return task
  }

  waitForInput(taskId: string): Promise<LabTask> {
    const task = this.get(taskId)
    if (task.status !== "input_required") return Promise.resolve(task)
    return new Promise((resolve) => {
      this.waiters.set(taskId, () => resolve(this.get(taskId)))
    })
  }

  isCancelled(taskId: string): boolean {
    return this.get(taskId).cancelRequested || this.get(taskId).status === "cancelled"
  }

  snapshot(task: LabTask, resultType: "task" | "complete"): WireTask {
    const wire: WireTask = {
      resultType,
      taskId: task.taskId,
      status: task.status,
      statusMessage: task.statusMessage,
      createdAt: task.createdAt,
      lastUpdatedAt: task.lastUpdatedAt,
      ttlMs: task.ttlMs,
      pollIntervalMs: task.pollIntervalMs,
    }
    if (task.status === "input_required" && task.inputRequests) {
      wire.inputRequests = task.inputRequests
    }
    if (task.status === "completed" && task.result) {
      wire.result = task.result
    }
    if (task.status === "failed" && task.error) {
      wire.error = task.error
    }
    return wire
  }

  private assertLive(task: LabTask) {
    if (TERMINAL.has(task.status)) {
      throw new TaskError(-32602, `Task ${task.taskId} is already ${task.status}`)
    }
  }

  private transition(task: LabTask, status: TaskStatus, message: string) {
    if (TERMINAL.has(task.status) && task.status !== status) {
      throw new TaskError(-32602, `Task ${task.taskId} is already ${task.status}`)
    }
    task.status = status
    task.statusMessage = message
    task.lastUpdatedAt = this.iso()
    this.push(task, status, message)
  }

  private push(task: LabTask, status: TaskStatus, message: string) {
    task.timeline.push({ at: this.iso(), status, message })
  }

  private iso() {
    return this.now().toISOString()
  }
}

export function readFocus(inputResponses: InputResponseMap): string | undefined {
  const body = inputResponses.focus
  if (!body || body.action === "decline" || body.action === "cancel") return undefined
  const content = body.content ?? {}
  const value = content.focus ?? content.input ?? content.text
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function legalTransition(
  from: TaskStatus,
  to: TaskStatus,
  via: "tick" | "input" | "cancel" | "complete",
): boolean {
  if (TERMINAL.has(from)) return false
  if (via === "cancel") return to === "cancelled"
  if (via === "input") return from === "input_required" && to === "working"
  if (via === "complete") return from === "working" && to === "completed"
  if (via === "tick") {
    return (
      (from === "working" && to === "input_required") ||
      (from === "working" && to === "completed")
    )
  }
  return false
}
