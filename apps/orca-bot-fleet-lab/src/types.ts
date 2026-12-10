export type RuleKind = "label" | "keyword" | "path"

export type RoutingRule = {
  id: string
  kind: RuleKind
  pattern: string
  weight: number
}

export type Bot = {
  id: string
  name: string
  rolePrompt: string
  modelRoute: string
  rules: RoutingRule[]
}

export type IssueSource = "github" | "linear"

export type MockIssue = {
  id: string
  source: IssueSource
  key: string
  title: string
  body: string
  labels: string[]
  paths: string[]
}

export type RouteMatch = {
  ruleId: string
  kind: RuleKind
  pattern: string
  evidence: string
  weight: number
}

export type BotScore = {
  botId: string
  botName: string
  modelRoute: string
  score: number
}

export type RouteDecision = {
  botId: string
  botName: string
  modelRoute: string
  score: number
  matches: RouteMatch[]
  scores: BotScore[]
  overridden: boolean
  fallback: boolean
  summary: string
}

export type TimelineKind =
  | "queued"
  | "routed"
  | "worktree_created"
  | "agent"
  | "done"
  | "failed"
  | "log"

export type TimelineEvent = {
  id: string
  at: number
  kind: TimelineKind
  message: string
}

export type TaskStatus = "queued" | "running" | "done" | "failed" | "cleaned"

export type AgentMode = "stub" | "cli"

export type Task = {
  id: string
  issueId: string
  issueKey: string
  issueTitle: string
  botId: string
  botName: string
  modelRoute: string
  overrideBotId?: string
  status: TaskStatus
  branch: string
  worktreePath: string
  createdAt: number
  decision: RouteDecision
  events: TimelineEvent[]
  agentMode: AgentMode
}

export type LineComment = {
  id: string
  taskId: string
  path: string
  line: number
  body: string
  createdAt: number
}

export type DiffLine = {
  type: "ctx" | "add" | "del" | "hunk" | "meta"
  text: string
  oldLine?: number
  newLine?: number
}

export type DiffFile = {
  path: string
  lines: DiffLine[]
}

export type LabStatus = {
  agentCmdConfigured: boolean
  agentCmdPreview: string | null
  dataDir: string
}
