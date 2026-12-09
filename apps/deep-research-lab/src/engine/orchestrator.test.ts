import { describe, expect, test } from "bun:test"
import { allClaimsCited, uncitedClaims } from "./citations"
import { SAMPLE_QUESTION } from "./corpus"
import { mockPlanner, mockSearch } from "./mock"
import { ResearchSession, quotesFromLanes } from "./orchestrator"
import type { ResearchEvent, SubQuestion } from "./types"

function collect() {
  const events: ResearchEvent[] = []
  const sessionOf = (extra: ConstructorParameters<typeof ResearchSession>[0]) =>
    new ResearchSession({
      stepDelayMs: 0,
      stallTimeoutMs: 40,
      emit: (event) => events.push(event),
      ...extra,
    })
  return { events, sessionOf }
}

async function waitUntil(
  predicate: () => boolean,
  timeoutMs = 1000,
): Promise<void> {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error("timed out waiting")
    await Bun.sleep(5)
  }
}

describe("budget enforcement", () => {
  test("a lane never exceeds its search-step budget", async () => {
    const { events, sessionOf } = collect()
    const session = sessionOf({
      question: SAMPLE_QUESTION,
      stepBudget: 3,
    })
    const report = await session.run()

    const steps = events.filter((event) => event.type === "step")
    expect(steps.length).toBeGreaterThan(0)
    for (const step of steps) {
      if (step.type !== "step") continue
      expect(step.used).toBeLessThanOrEqual(3)
      expect(step.budget).toBe(3)
    }

    const done = events.filter((event) => event.type === "lane_done")
    expect(done.length).toBe(4)
    for (const event of done) {
      if (event.type !== "lane_done") continue
      expect(event.stepsUsed).toBeLessThanOrEqual(3)
      expect(event.status).toBe("budget_exhausted")
    }

    expect(report).toBeDefined()
    expect(events.some((event) => event.type === "report")).toBe(true)
  })
})

describe("stall cancellation", () => {
  const plan: SubQuestion[] = [
    { id: "fast", title: "Fast track: Harbor Auto dates", angle: "Harbor Auto 2028 pack" },
    { id: "slow", title: "Slow track: hanging search", angle: "SLOWTRACK hang forever" },
    { id: "also-fast", title: "Also fast: germanium offtake", angle: "germanium offtake 11 tonnes" },
  ]

  test("lead cancels a stalled lane after the timeout and still synthesizes", async () => {
    const { events, sessionOf } = collect()
    const session = sessionOf({
      question: "Fixture stall case",
      stepBudget: 6,
      stallTimeoutMs: 30,
      planner: async () => plan,
      search: async (query) => {
        if (query.includes("SLOWTRACK")) {
          await Bun.sleep(5_000)
          return []
        }
        return mockSearch(query)
      },
    })

    const running = session.run()
    await waitUntil(() => events.some((event) => event.type === "lane_start" && event.laneId === "slow"))
    session.stall("slow")
    const report = await running

    expect(events.some((event) => event.type === "stall_queued" && event.laneId === "slow")).toBe(
      true,
    )
    const cancelled = events.find((event) => event.type === "lane_cancelled")
    expect(cancelled).toMatchObject({ type: "lane_cancelled", laneId: "slow", reason: "stalled" })

    const finished = events.filter(
      (event) => event.type === "lane_done" && (event.laneId === "fast" || event.laneId === "also-fast"),
    )
    expect(finished.length).toBe(2)

    expect(report).toBeDefined()
    expect(report?.unresolved.some((item) => item.reason === "cancelled")).toBe(true)
    expect(events.at(-1)?.type).toBe("done")
  })

  test("stalling a finished lane is a no-op", async () => {
    const { events, sessionOf } = collect()
    const session = sessionOf({
      question: SAMPLE_QUESTION,
      stepBudget: 10,
    })
    await session.run()
    const before = events.length
    session.stall("oem")
    expect(events.length).toBe(before)
  })
})

describe("citation linking", () => {
  test("every claim in the fixture report maps to a kept quote", async () => {
    const { events, sessionOf } = collect()
    const session = sessionOf({
      question: SAMPLE_QUESTION,
      stepBudget: 10,
    })
    const report = await session.run()
    expect(report).toBeDefined()
    if (!report) throw new Error("expected report")

    const quotes = events
      .filter((event) => event.type === "quote")
      .map((event) => (event.type === "quote" ? event.quote : undefined))
      .filter((quote) => quote !== undefined)

    expect(quotes.length).toBeGreaterThan(0)
    expect(report.sections.length).toBeGreaterThan(0)
    expect(report.topLine[0].length).toBeGreaterThan(0)
    expect(report.topLine[1].length).toBeGreaterThan(0)
    expect(uncitedClaims(report, quotes)).toEqual([])
    expect(allClaimsCited(report, quotes)).toBe(true)
  })
})

describe("planner shape", () => {
  test("mock planner returns 3–5 sub-questions", async () => {
    const sample = await mockPlanner(SAMPLE_QUESTION)
    expect(sample.length).toBeGreaterThanOrEqual(3)
    expect(sample.length).toBeLessThanOrEqual(5)
    const other = await mockPlanner("sodium-ion grid cost outlook")
    expect(other.length).toBeGreaterThanOrEqual(3)
    expect(other.length).toBeLessThanOrEqual(5)
  })
})

describe("quotesFromLanes helper", () => {
  test("dedupes quotes across lanes", async () => {
    const { sessionOf } = collect()
    const session = sessionOf({ question: SAMPLE_QUESTION, stepBudget: 4 })
    await session.run()
    const quotes = quotesFromLanes([
      {
        id: "a",
        question: { id: "a", title: "a", angle: "a" },
        status: "done",
        stepsUsed: 1,
        stepBudget: 4,
        findings: [],
        quotes: [
          { id: "x", sourceId: "s", text: "one" },
          { id: "x", sourceId: "s", text: "one" },
        ],
      },
    ])
    expect(quotes).toHaveLength(1)
  })
})
