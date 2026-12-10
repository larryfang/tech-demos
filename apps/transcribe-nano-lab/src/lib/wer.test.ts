import { describe, expect, test } from "bun:test"
import { tokenize, wordErrorRate } from "./wer"

describe("tokenize", () => {
  test("lowercases and strips punctuation", () => {
    expect(tokenize("Hi, this is Avery!")).toEqual(["hi", "this", "is", "avery"])
  })

  test("keeps digits and apostrophes", () => {
    expect(tokenize("Reply 1 to confirm it's Tuesday")).toEqual([
      "reply",
      "1",
      "to",
      "confirm",
      "it's",
      "tuesday",
    ])
  })
})

describe("wordErrorRate", () => {
  test("identical transcripts score 0", () => {
    const ref = "Hi this is Avery from Northwind Logistics"
    const result = wordErrorRate(ref, ref)
    expect(result.wer).toBe(0)
    expect(result.substitutions).toBe(0)
    expect(result.deletions).toBe(0)
    expect(result.insertions).toBe(0)
    expect(result.ops.every((op) => op.type === "equal")).toBe(true)
  })

  test("punctuation and case do not count as errors", () => {
    const result = wordErrorRate(
      "Thank you for calling Acme Support.",
      "thank you for calling acme support",
    )
    expect(result.wer).toBe(0)
  })

  test("substitution: specialist vs agent", () => {
    const result = wordErrorRate(
      "A specialist will be with you shortly",
      "An agent will be with you shortly",
    )
    expect(result.n).toBe(7)
    expect(result.substitutions).toBe(2)
    expect(result.deletions).toBe(0)
    expect(result.insertions).toBe(0)
    expect(result.wer).toBeCloseTo(2 / 7)
    expect(result.ops.filter((op) => op.type === "sub")).toEqual([
      { type: "sub", ref: "a", hyp: "an" },
      { type: "sub", ref: "specialist", hyp: "agent" },
    ])
  })

  test("deletion and insertion", () => {
    const result = wordErrorRate("call me back tomorrow", "call back tomorrow please")
    expect(result.deletions).toBe(1)
    expect(result.insertions).toBe(1)
    expect(result.substitutions).toBe(0)
    expect(result.wer).toBeCloseTo(2 / 4)
  })

  test("empty reference with hypothesis is 100% WER", () => {
    const result = wordErrorRate("", "hello")
    expect(result.wer).toBe(1)
    expect(result.insertions).toBe(1)
  })

  test("empty vs empty is 0", () => {
    expect(wordErrorRate("", "").wer).toBe(0)
  })
})
