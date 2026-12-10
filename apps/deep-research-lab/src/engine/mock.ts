import { allClaimsCited, dropUncitedClaims } from "./citations"
import { CORPUS, SAMPLE_QUESTION, quoteById } from "./corpus"
import { bestQuote, searchCorpus } from "./search"
import type {
  Finding,
  PlannerFn,
  Quote,
  Report,
  SearchFn,
  SubQuestion,
  SynthInput,
  SynthesizerFn,
  UnresolvedItem,
} from "./types"

export const SAMPLE_PLAN: SubQuestion[] = [
  {
    id: "oem",
    title: "Which makers have published production timelines?",
    angle: "OEM schedules and pilot lines",
  },
  {
    id: "metrics",
    title: "What energy density and cycle-life numbers appear in primary tests?",
    angle: "Lab and pilot cell metrics",
  },
  {
    id: "safety",
    title: "What safety or thermal-runaway evidence exists for sulfide cells?",
    angle: "Safety primary sources",
  },
  {
    id: "cost",
    title: "What cost and supply-chain limits remain versus lithium-ion?",
    angle: "Germanium, foil, and competing chemistries",
  },
]

export type ScriptStep =
  | { action: "search"; query: string }
  | { action: "verify"; quoteId: string; finding: string }

export const SAMPLE_SCRIPTS: Record<string, ScriptStep[]> = {
  oem: [
    { action: "search", query: "Harbor Auto 2028 solid-state pack" },
    {
      action: "verify",
      quoteId: "harbor-q1",
      finding:
        "Harbor Auto still dates a solid-state pack to a 2028 low-volume halo model, not the volume architecture.",
    },
    { action: "search", query: "20 MWh sulfide pouch pilot engineering samples" },
    {
      action: "verify",
      quoteId: "nel-q1",
      finding:
        "A 20 MWh sulfide pouch pilot stood up in February 2026 as a process-learning line.",
    },
    { action: "search", query: "engineering samples 2027 customer packs" },
    {
      action: "verify",
      quoteId: "nel-q3",
      finding: "The pilot lists first customer packs as engineering samples in 2027, not volume supply.",
    },
  ],
  metrics: [
    { action: "search", query: "50 Ah sulfide cycle life 25 C" },
    {
      action: "verify",
      quoteId: "jes-q1",
      finding:
        "A 50 Ah sulfide pouch retained 82 percent capacity at cycle 620 under 0.33 C at 25 °C.",
    },
    { action: "search", query: "280 Wh/kg gravimetric energy sulfide" },
    {
      action: "verify",
      quoteId: "jes-q2",
      finding: "The same tested stack started at 280 Wh/kg and fell to 248 Wh/kg by cycle 400.",
    },
    { action: "search", query: "420 Wh/kg 5 Ah all-solid 1000 cycle" },
    {
      action: "verify",
      quoteId: "northcell-q2",
      finding:
        "A 5 Ah lab stack is quoted at 420 Wh/kg beginning of life, excluding pack overhead.",
    },
  ],
  safety: [
    { action: "search", query: "nail penetration 5 Ah sulfide cells" },
    {
      action: "verify",
      quoteId: "westport-q1",
      finding: "Nail tests on five 5 Ah sulfide cells peaked at 41–67 °C surface temperature.",
    },
    { action: "search", query: "thermal runaway sulfide lab note" },
    {
      action: "verify",
      quoteId: "westport-q2",
      finding: "The same lab note recorded no thermal runaway on those 5 Ah cells.",
    },
    { action: "search", query: "50 Ah format safety docket missing" },
    {
      action: "verify",
      quoteId: "westport-q3",
      finding: "Westport cautions that 50 Ah format safety data is not in the docket.",
    },
    { action: "search", query: "dendrite short formation lots LPSCl" },
    {
      action: "verify",
      quoteId: "dendrite-q1",
      finding: "The 20 MWh pilot saw a 7 percent dendrite-short fail rate in week-11 formation lots.",
    },
  ],
  cost: [
    { action: "search", query: "germanium LPSCl 42 kg per MWh" },
    {
      action: "verify",
      quoteId: "supply-q1",
      finding: "The 50 Ah LPSCl recipe consumes 42 kg of germanium per MWh of cells.",
    },
    { action: "search", query: "germanium offtake 11 tonnes versus 28" },
    {
      action: "verify",
      quoteId: "supply-q2",
      finding: "2026 germanium offtake is 11 tonnes against a 28-tonne full-line need.",
    },
    { action: "search", query: "sodium-ion 64 kWh versus sulfide EV pack" },
    {
      action: "verify",
      quoteId: "minerals-q1",
      finding:
        "Sodium-ion grid modules cleared at $64/kWh versus a modeled $188/kWh sulfide EV pack at 10 GWh.",
    },
  ],
}

export const mockSearch: SearchFn = (query) => searchCorpus(query, CORPUS)

export const mockPlanner: PlannerFn = async (question) => {
  if (isSampleTopic(question)) return SAMPLE_PLAN.map((item) => ({ ...item }))
  return genericPlan(question)
}

export const mockSynthesizer: SynthesizerFn = async (input) => {
  return synthesizeMock(input)
}

export function isSampleTopic(question: string): boolean {
  const q = question.trim().toLowerCase()
  if (q === SAMPLE_QUESTION.toLowerCase()) return true
  return q.includes("solid-state") && (q.includes("battery") || q.includes("ev"))
}

export function stepsForLane(question: SubQuestion): ScriptStep[] {
  const script = SAMPLE_SCRIPTS[question.id]
  if (script) return script
  return genericSteps(question)
}

export function quoteForStep(step: ScriptStep): Quote | undefined {
  if (step.action !== "verify") return undefined
  return quoteById(step.quoteId)
}

function genericPlan(question: string): SubQuestion[] {
  const topic = question.trim() || "the topic"
  return [
    {
      id: "primary",
      title: `Primary evidence on ${clip(topic, 72)}`,
      angle: `${topic} published measurements`,
    },
    {
      id: "counter",
      title: `Limits and counter-evidence on ${clip(topic, 64)}`,
      angle: `${topic} failures and caveats`,
    },
    {
      id: "timeline",
      title: `Timelines and deployment for ${clip(topic, 64)}`,
      angle: `${topic} dates and scale`,
    },
    {
      id: "open",
      title: `Gaps still open on ${clip(topic, 72)}`,
      angle: `${topic} missing measurements`,
    },
  ]
}

function genericSteps(question: SubQuestion): ScriptStep[] {
  const queries = [question.angle, question.title, `${question.angle} primary source`]
  const steps: ScriptStep[] = []
  const usedQuotes = new Set<string>()
  for (const query of queries) {
    steps.push({ action: "search", query })
    const hits = searchCorpus(query, CORPUS, 1)
    const source = hits[0]?.source
    if (!source) continue
    const quote = bestQuote(source, query)
    if (!quote || usedQuotes.has(quote.id)) continue
    usedQuotes.add(quote.id)
    steps.push({
      action: "verify",
      quoteId: quote.id,
      finding: `${quote.text} — kept from ${source.title}.`,
    })
  }
  return steps
}

export function synthesizeMock(input: SynthInput): Report {
  const quotes = input.lanes.flatMap((lane) => lane.quotes)
  const sections = input.lanes
    .filter((lane) => lane.findings.length > 0)
    .map((lane) => ({
      heading: lane.question.title,
      claims: lane.findings.map((finding) => claimFromFinding(finding)),
    }))

  const unresolved: UnresolvedItem[] = []
  for (const lane of input.lanes) {
    if (lane.status === "cancelled") {
      unresolved.push({
        reason: "cancelled",
        text: `Track “${lane.question.title}” was cancelled after a stall; ${lane.findings.length} partial finding(s) kept.`,
      })
    } else if (lane.status === "budget_exhausted") {
      unresolved.push({
        reason: "budget",
        text: `Track “${lane.question.title}” hit its search budget after ${lane.stepsUsed} step(s).`,
      })
    }
  }

  const density280 = findFinding(input, "jes-q2")
  const density420 = findFinding(input, "northcell-q2")
  if (density280 && density420) {
    unresolved.push({
      reason: "conflict",
      text: "Cell-level energy claims conflict: 280 Wh/kg on a 50 Ah stack versus 420 Wh/kg on a 5 Ah lab cell that used foil the production line cannot run.",
    })
  }

  if (findFinding(input, "westport-q3")) {
    unresolved.push({
      reason: "missing",
      text: "Nail-penetration data covers 5 Ah cells only; 50 Ah format safety figures are not in the docket.",
    })
  }

  const claims = sections.flatMap((section) => section.claims)
  const topLine: [string, string] = [
    claims[0]?.text ?? "Verified primary quotes were too thin to support a firm headline.",
    claims[1]?.text ??
      "Remaining tracks either stalled, exhausted their search budget, or only restated gaps.",
  ]

  const report = dropUncitedClaims({ topLine, sections, unresolved }, quotes)
  if (!allClaimsCited(report, quotes) && report.sections.length > 0) {
    return dropUncitedClaims(report, quotes)
  }
  return report
}

function claimFromFinding(finding: Finding) {
  return {
    id: `c-${finding.id}`,
    text: finding.text,
    quoteId: finding.quoteId,
    sourceId: finding.sourceId,
  }
}

function findFinding(input: SynthInput, quoteId: string): Finding | undefined {
  for (const lane of input.lanes) {
    const hit = lane.findings.find((finding) => finding.quoteId === quoteId)
    if (hit) return hit
  }
  return undefined
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, max - 1)}…`
}
