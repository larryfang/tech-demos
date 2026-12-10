import { realTimeFactor } from "../src/lib/rtf"
import type { EngineId, EngineStatus, TranscriptResult } from "../src/lib/types"
import { transcribeCohereApi } from "./cohere-api"
import { transcribeFixture } from "./fixture"
import { transcribeMetal } from "./metal"

export type ProbeEnv = {
  platform: string
  arch: string
  metalBin?: string
  whichMetal?: string | null
  apiKey?: string
}

export const ENGINE_ORDER: EngineId[] = ["cohere-metal", "cohere-api", "fixture"]

const LABELS: Record<EngineId, string> = {
  "cohere-metal": "cohere-metal (Apple Silicon GPU)",
  "cohere-api": "Cohere API — Transcribe 2.0 Nano",
  fixture: "Fixture (bundled clips)",
}

export function readProbeEnv(): ProbeEnv {
  return {
    platform: process.platform,
    arch: process.arch,
    metalBin: process.env.COHERE_METAL_BIN,
    whichMetal: Bun.which("cohere-metal"),
    apiKey: process.env.COHERE_API_KEY || process.env.CO_API_KEY,
  }
}

export function metalBinary(env: ProbeEnv): string | undefined {
  return env.metalBin || env.whichMetal || undefined
}

export function probeEngines(env: ProbeEnv): EngineStatus[] {
  const metalOk = env.platform === "darwin" && env.arch === "arm64" && Boolean(metalBinary(env))
  let metalReason: string | undefined
  if (!(env.platform === "darwin" && env.arch === "arm64")) {
    metalReason = `Requires Apple Silicon macOS (darwin/arm64). This host is ${env.platform}/${env.arch}.`
  } else if (!metalBinary(env)) {
    metalReason = "No cohere-metal binary on PATH or COHERE_METAL_BIN."
  }

  const apiOk = Boolean(env.apiKey)
  const apiReason = apiOk
    ? undefined
    : "Set COHERE_API_KEY (or CO_API_KEY) to call Cohere's Audio Transcriptions API with cohere-transcribe-2.0-nano."

  return [
    {
      id: "cohere-metal",
      label: LABELS["cohere-metal"],
      available: metalOk,
      reason: metalOk ? undefined : metalReason,
    },
    {
      id: "cohere-api",
      label: LABELS["cohere-api"],
      available: apiOk,
      reason: apiReason,
    },
    {
      id: "fixture",
      label: LABELS.fixture,
      available: true,
    },
  ]
}

export function resolveEngine(
  requested: string | undefined,
  statuses: EngineStatus[],
): EngineId {
  const available = statuses.filter((status) => status.available)
  if (!requested || requested === "auto") {
    for (const id of ENGINE_ORDER) {
      if (available.some((status) => status.id === id)) return id
    }
    throw new Error("No transcription engine is available.")
  }

  if (!ENGINE_ORDER.includes(requested as EngineId)) {
    throw new Error(`Unknown engine "${requested}".`)
  }

  const status = statuses.find((item) => item.id === requested)
  if (!status?.available) {
    throw new Error(status?.reason ?? `Engine "${requested}" is not available.`)
  }
  return requested as EngineId
}

export type TranscribeInput = {
  filePath: string
  filename: string
  sampleId?: string
  sha256?: string
  durationSec?: number
}

export async function runEngine(
  engine: EngineId,
  input: TranscribeInput,
  env: ProbeEnv,
): Promise<TranscriptResult> {
  const started = performance.now()
  let result: Omit<TranscriptResult, "processingMs" | "rtf" | "engine">

  if (engine === "fixture") {
    result = await transcribeFixture(input)
  } else if (engine === "cohere-api") {
    result = await transcribeCohereApi(input, env.apiKey)
  } else {
    result = await transcribeMetal(input, metalBinary(env))
  }

  const processingMs = Math.max(1, performance.now() - started)
  return {
    ...result,
    engine,
    processingMs,
    rtf: realTimeFactor(result.durationSec, processingMs),
  }
}
