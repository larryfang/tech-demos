import { collectedQuotes } from "./citations"
import { isAbortError, sleep } from "./clock"
import { quoteById } from "./corpus"
import {
  geminiKey,
  isMockMode,
  livePlanner,
  liveSynthesizer,
} from "./gemini"
import { mockPlanner, mockSearch, mockSynthesizer, stepsForLane } from "./mock"
import type {
  Finding,
  LaneResult,
  PlannerFn,
  Quote,
  Report,
  ResearchEvent,
  SearchFn,
  SubQuestion,
  SynthesizerFn,
} from "./types"

export const DEFAULT_STEP_BUDGET = 10
export const DEFAULT_STALL_TIMEOUT_MS = 2200
export const DEFAULT_STEP_DELAY_MS = 420

export type ResearchOptions = {
  question: string
  stepBudget?: number
  stallTimeoutMs?: number
  stepDelayMs?: number
  mock?: boolean
  planner?: PlannerFn
  synthesizer?: SynthesizerFn
  search?: SearchFn
  emit?: (event: ResearchEvent) => void
}

export class ResearchSession {
  readonly question: string
  readonly stepBudget: number
  readonly stallTimeoutMs: number
  readonly stepDelayMs: number
  readonly mock: boolean
  private readonly planner: PlannerFn
  private readonly synthesizer: SynthesizerFn
  private readonly search: SearchFn
  private readonly emit: (event: ResearchEvent) => void
  private readonly parent = new AbortController()
  private readonly laneAbort = new Map<string, AbortController>()
  private readonly stallWatchers = new Map<string, AbortController>()
  private readonly lanes = new Map<string, LaneResult>()
  private findingSeq = 0

  constructor(options: ResearchOptions) {
    this.question = options.question.trim()
    this.stepBudget = options.stepBudget ?? DEFAULT_STEP_BUDGET
    this.stallTimeoutMs = options.stallTimeoutMs ?? DEFAULT_STALL_TIMEOUT_MS
    this.stepDelayMs = options.stepDelayMs ?? DEFAULT_STEP_DELAY_MS
    this.mock = options.mock ?? isMockMode()
    const key = geminiKey()
    this.planner =
      options.planner ?? (this.mock || !key ? mockPlanner : livePlanner(key))
    this.synthesizer =
      options.synthesizer ?? (this.mock || !key ? mockSynthesizer : liveSynthesizer(key))
    this.search = options.search ?? mockSearch
    this.emit = options.emit ?? (() => undefined)
  }

  stall(laneId: string): void {
    const lane = this.lanes.get(laneId)
    if (!lane) return
    if (lane.status !== "running" && lane.status !== "queued") return
    if (this.stallWatchers.has(laneId)) return
    const watcher = new AbortController()
    this.stallWatchers.set(laneId, watcher)
    lane.status = "stalling"
    this.emit({ type: "stall_queued", laneId })
    void this.watchStall(laneId, watcher.signal)
  }

  cancelAll(): void {
    this.parent.abort()
    for (const watcher of this.stallWatchers.values()) watcher.abort()
  }

  async run(): Promise<Report | undefined> {
    this.emit({ type: "mode", mock: this.mock })
    if (!this.question) {
      this.emit({ type: "error", message: "Enter a research question." })
      this.emit({ type: "done" })
      return undefined
    }

    const questions = await this.planner(this.question)
    const clipped = questions.slice(0, 5)
    if (clipped.length < 3) {
      this.emit({ type: "error", message: "Planner returned fewer than 3 sub-questions." })
      this.emit({ type: "done" })
      return undefined
    }
    this.emit({ type: "plan", questions: clipped })

    for (const question of clipped) {
      this.lanes.set(question.id, emptyLane(question, this.stepBudget))
    }

    await Promise.all(clipped.map((question) => this.runLane(question)))

    const lanes = clipped.map((question) => this.lanes.get(question.id)!)
    const report = await this.synthesizer({ question: this.question, lanes })
    this.emit({ type: "report", report })
    this.emit({ type: "done" })
    return report
  }

  private async watchStall(laneId: string, signal: AbortSignal): Promise<void> {
    try {
      await sleep(this.stallTimeoutMs, signal)
    } catch {
      return
    }
    this.laneAbort.get(laneId)?.abort()
  }

  private async runLane(question: SubQuestion): Promise<void> {
    const lane = this.lanes.get(question.id)
    if (!lane) return
    const controller = new AbortController()
    this.laneAbort.set(question.id, controller)
    const signal = AbortSignal.any([this.parent.signal, controller.signal])
    lane.status = "running"
    this.emit({ type: "lane_start", laneId: question.id })

    try {
      const steps = stepsForLane(question)
      for (const step of steps) {
        if (signal.aborted) throw abortedFrom(signal)
        if (lane.stepsUsed >= this.stepBudget) {
          lane.status = "budget_exhausted"
          this.finishLane(lane)
          return
        }
        lane.stepsUsed += 1
        this.emit({
          type: "step",
          laneId: question.id,
          used: lane.stepsUsed,
          budget: this.stepBudget,
          action: step.action,
          query: step.action === "search" ? step.query : undefined,
        })
        const delay =
          question.id === "safety" ? this.stepDelayMs * 2.5 : this.stepDelayMs
        await sleep(delay, signal)

        if (step.action === "search") {
          await withAbort(this.search(step.query), signal)
          continue
        }

        const quote = quoteById(step.quoteId)
        if (!quote) continue
        this.keepQuote(lane, quote)
        const finding: Finding = {
          id: `f${++this.findingSeq}`,
          laneId: question.id,
          text: step.finding,
          quoteId: quote.id,
          sourceId: quote.sourceId,
        }
        lane.findings.push(finding)
        this.emit({ type: "finding", finding })
      }

      if (lane.stepsUsed >= this.stepBudget && steps.length > lane.stepsUsed) {
        lane.status = "budget_exhausted"
      } else {
        lane.status = "done"
      }
      this.finishLane(lane)
    } catch (error) {
      if (isAbortError(error) || signal.aborted) {
        lane.status = "cancelled"
        this.emit({
          type: "lane_cancelled",
          laneId: question.id,
          reason: "stalled",
          stepsUsed: lane.stepsUsed,
        })
        this.clearStallWatcher(question.id)
        return
      }
      lane.status = "cancelled"
      this.emit({
        type: "lane_cancelled",
        laneId: question.id,
        reason: error instanceof Error ? error.message : "lane failed",
        stepsUsed: lane.stepsUsed,
      })
      this.clearStallWatcher(question.id)
    }
  }

  private keepQuote(lane: LaneResult, quote: Quote): void {
    if (lane.quotes.some((item) => item.id === quote.id)) return
    lane.quotes.push(quote)
    this.emit({ type: "quote", laneId: lane.id, quote })
  }

  private finishLane(lane: LaneResult): void {
    this.clearStallWatcher(lane.id)
    this.emit({
      type: "lane_done",
      laneId: lane.id,
      status: lane.status,
      stepsUsed: lane.stepsUsed,
    })
  }

  private clearStallWatcher(laneId: string): void {
    const watcher = this.stallWatchers.get(laneId)
    if (!watcher) return
    watcher.abort()
    this.stallWatchers.delete(laneId)
  }
}

export function quotesFromLanes(lanes: LaneResult[]): Quote[] {
  return collectedQuotes(lanes.map((lane) => lane.quotes))
}

function emptyLane(question: SubQuestion, budget: number): LaneResult {
  return {
    id: question.id,
    question,
    status: "queued",
    stepsUsed: 0,
    stepBudget: budget,
    findings: [],
    quotes: [],
  }
}

function abortedFrom(signal: AbortSignal): Error {
  const error = new Error("aborted")
  error.name = "AbortError"
  if (signal.reason instanceof Error) return signal.reason
  return error
}

function withAbort<T>(value: Promise<T> | T, signal: AbortSignal): Promise<T> {
  const pending = Promise.resolve(value)
  if (signal.aborted) return Promise.reject(abortedFrom(signal))
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortedFrom(signal))
    signal.addEventListener("abort", onAbort, { once: true })
    pending.then(
      (result) => {
        signal.removeEventListener("abort", onAbort)
        resolve(result)
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort)
        reject(error)
      },
    )
  })
}
