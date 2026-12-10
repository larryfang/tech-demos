import { probeAudioDuration } from "./duration"
import type { TranscribeInput } from "./engines"
import type { TranscriptResult, TranscriptWord } from "../src/lib/types"

type MetalJson = {
  text?: string
  words?: Array<{ text?: string; word?: string; start?: number; end?: number }>
}

export async function transcribeMetal(
  input: TranscribeInput,
  bin: string | undefined,
): Promise<Omit<TranscriptResult, "engine" | "processingMs" | "rtf">> {
  if (!bin) {
    throw new Error("cohere-metal binary not found.")
  }

  const proc = Bun.spawn([bin, "transcribe", "--timestamps", input.filePath], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (exitCode !== 0) {
    throw new Error(stderr.trim() || `cohere-metal exited ${exitCode}`)
  }

  const parsed = parseMetalOutput(stdout)
  const durationSec = input.durationSec ?? (await probeAudioDuration(input.filePath))
  return {
    text: parsed.text,
    words: parsed.words,
    durationSec,
    language: "en",
    sampleId: input.sampleId,
  }
}

export function parseMetalOutput(stdout: string): { text: string; words: TranscriptWord[] } {
  const trimmed = stdout.trim()
  if (!trimmed) return { text: "", words: [] }
  try {
    const json = JSON.parse(trimmed) as MetalJson
    const words = (json.words ?? [])
      .map((word) => ({
        text: String(word.text ?? word.word ?? "").trim(),
        start: Number(word.start ?? 0),
        end: Number(word.end ?? 0),
      }))
      .filter((word) => word.text.length > 0)
    const text = (json.text ?? words.map((word) => word.text).join(" ")).trim()
    return { text, words }
  } catch {
    return { text: trimmed, words: [] }
  }
}
