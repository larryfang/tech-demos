export type Quote = {
  id: string
  sourceId: string
  text: string
}

export type Source = {
  id: string
  title: string
  url: string
  published: string
  kind: "briefing" | "transcript" | "paper" | "memo" | "safety" | "policy"
  body: string
  quotes: Quote[]
}

export type SubQuestion = {
  id: string
  title: string
  angle: string
}

export type Finding = {
  id: string
  laneId: string
  text: string
  quoteId: string
  sourceId: string
}

export type Claim = {
  id: string
  text: string
  quoteId: string
  sourceId: string
}

export type ReportSection = {
  heading: string
  claims: Claim[]
}

export type UnresolvedReason = "conflict" | "missing" | "cancelled" | "budget"

export type UnresolvedItem = {
  text: string
  reason: UnresolvedReason
}

export type Report = {
  topLine: [string, string]
  sections: ReportSection[]
  unresolved: UnresolvedItem[]
}

export type LaneStatus =
  | "queued"
  | "running"
  | "done"
  | "stalling"
  | "cancelled"
  | "budget_exhausted"

export type LaneResult = {
  id: string
  question: SubQuestion
  status: LaneStatus
  stepsUsed: number
  stepBudget: number
  findings: Finding[]
  quotes: Quote[]
}

export type SearchHit = {
  source: Source
  score: number
  snippet: string
}

export type ResearchEvent =
  | { type: "mode"; mock: boolean }
  | { type: "plan"; questions: SubQuestion[] }
  | { type: "lane_start"; laneId: string }
  | {
      type: "step"
      laneId: string
      used: number
      budget: number
      action: string
      query?: string
    }
  | { type: "finding"; finding: Finding }
  | { type: "quote"; laneId: string; quote: Quote }
  | { type: "stall_queued"; laneId: string }
  | { type: "lane_done"; laneId: string; status: LaneStatus; stepsUsed: number }
  | { type: "lane_cancelled"; laneId: string; reason: string; stepsUsed: number }
  | { type: "report"; report: Report }
  | { type: "done" }
  | { type: "error"; message: string }

export type SynthInput = {
  question: string
  lanes: LaneResult[]
}

export type PlannerFn = (question: string) => Promise<SubQuestion[]>
export type SynthesizerFn = (input: SynthInput) => Promise<Report>
export type SearchFn = (query: string) => Promise<SearchHit[]> | SearchHit[]
