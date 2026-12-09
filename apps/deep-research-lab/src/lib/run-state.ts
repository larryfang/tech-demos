import type {
  Finding,
  LaneStatus,
  Quote,
  Report,
  ResearchEvent,
  SubQuestion,
} from "@/engine/types"

export type LaneStep = {
  used: number
  action: string
  query?: string
}

export type LaneView = {
  id: string
  title: string
  angle: string
  status: LaneStatus
  stepsUsed: number
  stepBudget: number
  steps: LaneStep[]
  findings: Finding[]
  quotes: Quote[]
}

export type RunView = {
  mock: boolean
  questions: SubQuestion[]
  lanes: LaneView[]
  report: Report | null
  error: string | null
  done: boolean
}

export function emptyRun(mock = true): RunView {
  return {
    mock,
    questions: [],
    lanes: [],
    report: null,
    error: null,
    done: false,
  }
}

export function applyEvent(view: RunView, event: ResearchEvent): RunView {
  switch (event.type) {
    case "mode":
      return { ...view, mock: event.mock }
    case "plan":
      return {
        ...view,
        questions: event.questions,
        lanes: event.questions.map((question) => ({
          id: question.id,
          title: question.title,
          angle: question.angle,
          status: "queued",
          stepsUsed: 0,
          stepBudget: 10,
          steps: [],
          findings: [],
          quotes: [],
        })),
      }
    case "lane_start":
      return patchLane(view, event.laneId, (lane) => ({ ...lane, status: "running" }))
    case "step":
      return patchLane(view, event.laneId, (lane) => ({
        ...lane,
        stepsUsed: event.used,
        stepBudget: event.budget,
        steps: [...lane.steps, { used: event.used, action: event.action, query: event.query }],
      }))
    case "finding":
      return patchLane(view, event.finding.laneId, (lane) => ({
        ...lane,
        findings: [...lane.findings, event.finding],
      }))
    case "quote":
      return patchLane(view, event.laneId, (lane) => ({
        ...lane,
        quotes: lane.quotes.some((quote) => quote.id === event.quote.id)
          ? lane.quotes
          : [...lane.quotes, event.quote],
      }))
    case "stall_queued":
      return patchLane(view, event.laneId, (lane) => ({ ...lane, status: "stalling" }))
    case "lane_done":
      return patchLane(view, event.laneId, (lane) => ({
        ...lane,
        status: event.status,
        stepsUsed: event.stepsUsed,
      }))
    case "lane_cancelled":
      return patchLane(view, event.laneId, (lane) => ({
        ...lane,
        status: "cancelled",
        stepsUsed: event.stepsUsed,
      }))
    case "report":
      return { ...view, report: event.report }
    case "error":
      return { ...view, error: event.message, done: true }
    case "done":
      return { ...view, done: true }
  }
}

function patchLane(view: RunView, laneId: string, update: (lane: LaneView) => LaneView): RunView {
  return {
    ...view,
    lanes: view.lanes.map((lane) => (lane.id === laneId ? update(lane) : lane)),
  }
}

export function allQuotes(view: RunView): Quote[] {
  const seen = new Set<string>()
  const quotes: Quote[] = []
  for (const lane of view.lanes) {
    for (const quote of lane.quotes) {
      if (seen.has(quote.id)) continue
      seen.add(quote.id)
      quotes.push(quote)
    }
  }
  return quotes
}
