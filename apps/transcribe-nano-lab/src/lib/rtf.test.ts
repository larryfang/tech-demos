import { describe, expect, test } from "bun:test"
import { formatMs, formatRtf, realTimeFactor } from "./rtf"

describe("realTimeFactor", () => {
  test("duration / processing time (higher is faster)", () => {
    expect(realTimeFactor(10, 2000)).toBe(5)
    expect(realTimeFactor(11.766, 42)).toBeCloseTo(11.766 / 0.042)
  })

  test("zero processing with audio is infinity", () => {
    expect(realTimeFactor(8, 0)).toBe(Number.POSITIVE_INFINITY)
  })

  test("zero duration and zero processing is 0", () => {
    expect(realTimeFactor(0, 0)).toBe(0)
  })

  test("rejects negatives", () => {
    expect(() => realTimeFactor(-1, 10)).toThrow()
    expect(() => realTimeFactor(1, -10)).toThrow()
  })
})

describe("formatters", () => {
  test("formatRtf uses a times suffix", () => {
    expect(formatRtf(5)).toBe("5.00×")
    expect(formatRtf(12.34)).toBe("12.3×")
    expect(formatRtf(Number.POSITIVE_INFINITY)).toBe("∞×")
  })

  test("formatMs switches to seconds", () => {
    expect(formatMs(42)).toBe("42 ms")
    expect(formatMs(1240)).toBe("1.24 s")
  })
})
