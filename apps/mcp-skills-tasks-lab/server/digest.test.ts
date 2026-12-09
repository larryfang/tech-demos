import { describe, expect, test } from "bun:test"
import {
  encodeUtf8,
  skillDigest,
  tamperBytes,
  verifyAgainstEntry,
} from "./digest.ts"

const SAMPLE = encodeUtf8("---\nname: digest-check\ndescription: demo\n---\n# Hi\n")

describe("skillDigest", () => {
  test("formats sha256 plus 64 lowercase hex chars", () => {
    const digest = skillDigest(SAMPLE)
    expect(digest).toMatch(/^sha256:[0-9a-f]{64}$/)
  })

  test("same bytes produce the same digest", () => {
    expect(skillDigest(SAMPLE)).toBe(skillDigest(encodeUtf8(new TextDecoder().decode(SAMPLE))))
  })
})

describe("verifyAgainstEntry", () => {
  test("pass: size and digest match the published entry", () => {
    const published = { digest: skillDigest(SAMPLE), size: SAMPLE.byteLength }
    const result = verifyAgainstEntry(published, SAMPLE)
    expect(result.ok).toBe(true)
    expect(result.reason).toBe("ok")
    expect(result.digest).toBe(published.digest)
  })

  test("fail: tampered copy mismatches digest", () => {
    const published = { digest: skillDigest(SAMPLE), size: SAMPLE.byteLength }
    const tampered = tamperBytes(SAMPLE)
    const result = verifyAgainstEntry(published, tampered)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error("expected fail")
    expect(result.reason).toBe("digest")
    expect(result.digest).not.toBe(published.digest)
    expect(result.publishedDigest).toBe(published.digest)
  })

  test("fail: truncated copy mismatches size", () => {
    const published = { digest: skillDigest(SAMPLE), size: SAMPLE.byteLength }
    const truncated = SAMPLE.slice(0, 8)
    const result = verifyAgainstEntry(published, truncated)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error("expected fail")
    expect(result.reason).toBe("size")
  })
})
