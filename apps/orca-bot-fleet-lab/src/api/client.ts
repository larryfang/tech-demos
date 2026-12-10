import type {
  Bot,
  DiffFile,
  LabStatus,
  LineComment,
  MockIssue,
  RouteDecision,
  Task,
  TimelineEvent,
} from "../types.ts"

export type Bootstrap = {
  status: LabStatus
  bots: Bot[]
  issues: MockIssue[]
  tasks: Task[]
  comments: LineComment[]
}

async function parse<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string }
  if (!response.ok) {
    throw new Error(data.error || response.statusText)
  }
  return data
}

export function bootstrap(): Promise<Bootstrap> {
  return fetch("/api/bootstrap").then((r) => parse<Bootstrap>(r))
}

export function saveBots(bots: Bot[]): Promise<Bot[]> {
  return fetch("/api/bots", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bots),
  }).then((r) => parse<Bot[]>(r))
}

export function previewRoute(
  issueId: string,
  overrideBotId?: string,
): Promise<RouteDecision> {
  return fetch("/api/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ issueId, overrideBotId }),
  }).then((r) => parse<RouteDecision>(r))
}

export function dispatchTask(
  issueId: string,
  overrideBotId?: string,
): Promise<Task> {
  return fetch("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ issueId, overrideBotId }),
  }).then((r) => parse<Task>(r))
}

export function fetchDiff(
  taskId: string,
): Promise<{ raw: string; files: DiffFile[] }> {
  return fetch(`/api/tasks/${taskId}/diff`).then((r) =>
    parse<{ raw: string; files: DiffFile[] }>(r),
  )
}

export function addComment(
  taskId: string,
  payload: { path: string; line: number; body: string },
): Promise<LineComment> {
  return fetch(`/api/tasks/${taskId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).then((r) => parse<LineComment>(r))
}

export function cleanupTask(taskId: string): Promise<Task> {
  return fetch(`/api/tasks/${taskId}`, { method: "DELETE" }).then((r) =>
    parse<Task>(r),
  )
}

export function resetLab(): Promise<void> {
  return fetch("/api/reset", { method: "POST" }).then((r) => parse<void>(r))
}

export function subscribeTask(
  taskId: string,
  handlers: {
    onTask: (task: Task) => void
    onEvent?: (event: TimelineEvent) => void
  },
): () => void {
  const source = new EventSource(`/api/tasks/${taskId}/events`)
  source.addEventListener("snapshot", (msg) => {
    handlers.onTask(JSON.parse((msg as MessageEvent).data) as Task)
  })
  source.addEventListener("task", (msg) => {
    handlers.onTask(JSON.parse((msg as MessageEvent).data) as Task)
  })
  source.addEventListener("event", (msg) => {
    handlers.onEvent?.(JSON.parse((msg as MessageEvent).data) as TimelineEvent)
  })
  return () => source.close()
}
