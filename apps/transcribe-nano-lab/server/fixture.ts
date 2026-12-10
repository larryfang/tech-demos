import { matchSample } from "./catalog"
import type { TranscribeInput } from "./engines"
import type { TranscriptResult } from "../src/lib/types"

export async function transcribeFixture(
  input: TranscribeInput,
): Promise<Omit<TranscriptResult, "engine" | "processingMs" | "rtf">> {
  const sample = matchSample({
    sampleId: input.sampleId,
    filename: input.filename,
    sha256: input.sha256,
  })
  if (!sample) {
    throw new Error(
      "Fixture engine only covers bundled sample clips. Pick a sample, or switch to Cohere API / cohere-metal.",
    )
  }
  return {
    text: sample.fixtureText,
    words: sample.fixtureWords,
    durationSec: sample.durationSec,
    language: "en",
    sampleId: sample.id,
  }
}
