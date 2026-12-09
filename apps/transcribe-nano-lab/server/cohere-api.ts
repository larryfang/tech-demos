import { probeAudioDuration } from "./duration"
import type { TranscribeInput } from "./engines"
import type { TranscriptResult, TranscriptWord } from "../src/lib/types"

const COHERE_URL = "https://api.cohere.com/v2/audio/transcriptions"
const MODEL = "cohere-transcribe-2.0-nano"

type CohereWord = { word?: string; text?: string; start?: number; end?: number }
type CohereResponse = {
  text?: string
  duration?: number
  language?: string
  words?: CohereWord[]
  message?: string
}

export async function transcribeCohereApi(
  input: TranscribeInput,
  apiKey: string | undefined,
): Promise<Omit<TranscriptResult, "engine" | "processingMs" | "rtf">> {
  if (!apiKey) {
    throw new Error("COHERE_API_KEY is not set.")
  }

  const form = new FormData()
  form.append("model", MODEL)
  form.append("language", "auto")
  form.append("response_format", "verbose_json")
  form.append("timestamp_granularities[]", "word")
  form.append("file", Bun.file(input.filePath), input.filename)

  const response = await fetch(COHERE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  })
  const body = (await response.json()) as CohereResponse
  if (!response.ok) {
    throw new Error(body.message || `Cohere API ${response.status}`)
  }

  const words: TranscriptWord[] = (body.words ?? [])
    .map((word) => ({
      text: String(word.word ?? word.text ?? "").trim(),
      start: Number(word.start ?? 0),
      end: Number(word.end ?? 0),
    }))
    .filter((word) => word.text.length > 0)

  const durationSec =
    typeof body.duration === "number"
      ? body.duration
      : (input.durationSec ?? (await probeAudioDuration(input.filePath)))

  return {
    text: (body.text ?? words.map((word) => word.text).join(" ")).trim(),
    words,
    durationSec,
    language: body.language,
    sampleId: input.sampleId,
  }
}
