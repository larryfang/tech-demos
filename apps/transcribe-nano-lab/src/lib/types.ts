export type EngineId = "fixture" | "cohere-api" | "cohere-metal"

export type TranscriptWord = {
  text: string
  start: number
  end: number
}

export type EngineStatus = {
  id: EngineId
  label: string
  available: boolean
  reason?: string
}

export type TranscriptResult = {
  engine: EngineId
  text: string
  words: TranscriptWord[]
  durationSec: number
  processingMs: number
  rtf: number
  language?: string
  sampleId?: string
}

export type SampleClip = {
  id: string
  title: string
  blurb: string
  filename: string
  durationSec: number
  sha256: string
  reference: string
}

export type DiffOp =
  | { type: "equal"; ref: string; hyp: string }
  | { type: "sub"; ref: string; hyp: string }
  | { type: "del"; ref: string }
  | { type: "ins"; hyp: string }

export type WerResult = {
  wer: number
  n: number
  substitutions: number
  deletions: number
  insertions: number
  ops: DiffOp[]
}
