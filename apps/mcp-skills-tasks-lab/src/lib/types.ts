export type VerifyResult =
  | { ok: true; reason: "ok"; digest: string; size: number }
  | {
      ok: false
      reason: "size" | "digest"
      digest: string
      publishedDigest: string
      size: number
      publishedSize: number
    }

export type SkillFileView = {
  uri: string
  path: string
  digest: string
  size: number
  mimeType?: string
  text?: string
  verified: boolean
  verify: VerifyResult
}

export type SkillView = {
  uri: string
  name: string
  description: string
  files: SkillFileView[]
}

export type TaskStatus =
  | "working"
  | "input_required"
  | "completed"
  | "cancelled"
  | "failed"

export type TimelineEvent = {
  at: string
  status: TaskStatus
  message: string
}

export type WireTask = {
  resultType: string
  taskId: string
  status: TaskStatus
  statusMessage: string
  createdAt: string
  lastUpdatedAt: string
  ttlMs: number | null
  pollIntervalMs?: number
  inputRequests?: Record<string, unknown>
  result?: { content?: { type: string; text?: string }[]; isError?: boolean }
}

export type TaskPayload = {
  task: WireTask
  timeline: TimelineEvent[]
}
