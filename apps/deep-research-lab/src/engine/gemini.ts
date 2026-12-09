import { GoogleGenAI } from "@google/genai"
import { dropUncitedClaims } from "./citations"
import { CORPUS } from "./corpus"
import { mockPlanner, mockSynthesizer } from "./mock"
import type { PlannerFn, Report, SubQuestion, SynthInput, SynthesizerFn } from "./types"

export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash"

export function geminiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim()
  return key ? key : undefined
}

export function isMockMode(): boolean {
  return !geminiKey()
}

function client(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey })
}

export function livePlanner(apiKey: string): PlannerFn {
  return async (question) => {
    try {
      return await planWithGemini(apiKey, question)
    } catch {
      return mockPlanner(question)
    }
  }
}

export function liveSynthesizer(apiKey: string): SynthesizerFn {
  return async (input) => {
    try {
      return await synthesizeWithGemini(apiKey, input)
    } catch {
      return mockSynthesizer(input)
    }
  }
}

async function planWithGemini(apiKey: string, question: string): Promise<SubQuestion[]> {
  const ai = client(apiKey)
  const catalog = CORPUS.map((source) => `- ${source.id}: ${source.title}`).join("\n")
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "Split the research question into 3 to 5 independent sub-questions.",
              "Do not overlap angles. Prefer primary-source checks over recap.",
              "Return JSON only: {\"questions\":[{\"id\":\"short_slug\",\"title\":\"...\",\"angle\":\"...\"}]}",
              `Question: ${question}`,
              "Available local corpus titles (search stays on this set):",
              catalog,
            ].join("\n"),
          },
        ],
      },
    ],
    config: { responseMimeType: "application/json" },
  })
  const parsed = parseJson<{ questions?: SubQuestion[] }>(response.text ?? "")
  const questions = (parsed.questions ?? []).filter(
    (item) => item && typeof item.id === "string" && typeof item.title === "string",
  )
  if (questions.length < 3 || questions.length > 5) {
    throw new Error("planner returned an unusable question set")
  }
  return questions.map((item, index) => ({
    id: slug(item.id) || `q${index + 1}`,
    title: item.title.trim(),
    angle: (item.angle ?? item.title).trim(),
  }))
}

async function synthesizeWithGemini(apiKey: string, input: SynthInput): Promise<Report> {
  const ai = client(apiKey)
  const quotes = input.lanes.flatMap((lane) => lane.quotes)
  const allowed = quotes.map((quote) => ({
    id: quote.id,
    sourceId: quote.sourceId,
    text: quote.text,
  }))
  const findings = input.lanes.map((lane) => ({
    id: lane.id,
    title: lane.question.title,
    status: lane.status,
    findings: lane.findings,
  }))
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "Write a cited research report from the findings only.",
              "Every claim must include a quoteId from the allowed quote list. Never invent ids.",
              "Use a two-sentence topLine. Include an unresolved array for conflicts, missing data, cancelled tracks, or budget stops.",
              'JSON shape: {"topLine":["...", "..."],"sections":[{"heading":"...","claims":[{"id":"...","text":"...","quoteId":"...","sourceId":"..."}]}],"unresolved":[{"text":"...","reason":"conflict|missing|cancelled|budget"}]}',
              `Question: ${input.question}`,
              `Allowed quotes: ${JSON.stringify(allowed)}`,
              `Lane findings: ${JSON.stringify(findings)}`,
            ].join("\n"),
          },
        ],
      },
    ],
    config: { responseMimeType: "application/json" },
  })
  const parsed = parseJson<Report>(response.text ?? "")
  if (!Array.isArray(parsed.topLine) || parsed.topLine.length < 2) {
    throw new Error("synthesizer missing topLine")
  }
  const report: Report = {
    topLine: [String(parsed.topLine[0]), String(parsed.topLine[1])],
    sections: Array.isArray(parsed.sections) ? parsed.sections : [],
    unresolved: Array.isArray(parsed.unresolved) ? parsed.unresolved : [],
  }
  return dropUncitedClaims(report, quotes)
}

function parseJson<T>(text: string): T {
  const trimmed = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim()
  return JSON.parse(trimmed) as T
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32)
}
