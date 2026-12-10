import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { SAMPLES, matchSample } from "./catalog"
import { transcribeFixture } from "./fixture"
import { sha256File } from "./hash"
import { wordErrorRate } from "../src/lib/wer"

const samplesDir = join(import.meta.dir, "../public/samples")

describe("fixture engine", () => {
  test("returns bundled transcript for each sample id", async () => {
    for (const sample of SAMPLES) {
      const result = await transcribeFixture({
        filePath: join(samplesDir, sample.filename),
        filename: sample.filename,
        sampleId: sample.id,
      })
      expect(result.sampleId).toBe(sample.id)
      expect(result.text).toBe(sample.fixtureText)
      expect(result.words.length).toBeGreaterThan(0)
      expect(result.words[0]?.start).toBeGreaterThanOrEqual(0)
      expect(result.durationSec).toBe(sample.durationSec)
      const last = result.words.at(-1)
      expect(last?.end).toBeLessThanOrEqual(sample.durationSec + 0.2)
    }
  })

  test("matches a bundled wav by sha256", async () => {
    const sample = SAMPLES[0]
    const path = join(samplesDir, sample.filename)
    const sha256 = await sha256File(path)
    expect(sha256).toBe(sample.sha256)
    const result = await transcribeFixture({
      filePath: path,
      filename: "upload.wav",
      sha256,
    })
    expect(result.sampleId).toBe(sample.id)
  })

  test("matches by filename stem", () => {
    expect(matchSample({ filename: "hold-queue.wav" })?.id).toBe("hold-queue")
    expect(matchSample({ filename: "HOLD-QUEUE.WAV" })?.id).toBe("hold-queue")
  })

  test("unknown clips are rejected with a fixture-only message", async () => {
    await expect(
      transcribeFixture({
        filePath: "/tmp/unknown.wav",
        filename: "unknown.wav",
      }),
    ).rejects.toThrow(/bundled sample clips/)
  })

  test("hold-queue fixture disagrees with the reference (WER demo)", () => {
    const sample = SAMPLES.find((item) => item.id === "hold-queue")
    if (!sample) throw new Error("missing hold-queue")
    const wer = wordErrorRate(sample.reference, sample.fixtureText)
    expect(wer.wer).toBeGreaterThan(0)
    expect(wer.ops.some((op) => op.type === "sub" && op.hyp === "agent")).toBe(true)
  })
})
