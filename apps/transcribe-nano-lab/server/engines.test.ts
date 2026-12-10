import { describe, expect, test } from "bun:test"
import { probeEngines, resolveEngine, type ProbeEnv } from "./engines"
import { parseMetalOutput } from "./metal"

const linux: ProbeEnv = {
  platform: "linux",
  arch: "x64",
}

const macWithBinary: ProbeEnv = {
  platform: "darwin",
  arch: "arm64",
  whichMetal: "/usr/local/bin/cohere-metal",
}

const macNoBinary: ProbeEnv = {
  platform: "darwin",
  arch: "arm64",
}

const withKey: ProbeEnv = {
  platform: "linux",
  arch: "x64",
  apiKey: "test-key",
}

describe("probeEngines", () => {
  test("disables cohere-metal on Linux with an Apple Silicon reason", () => {
    const metal = probeEngines(linux).find((engine) => engine.id === "cohere-metal")
    expect(metal?.available).toBe(false)
    expect(metal?.reason).toContain("Apple Silicon")
    expect(metal?.reason).toContain("linux/x64")
  })

  test("enables cohere-metal on darwin/arm64 when a binary is found", () => {
    const metal = probeEngines(macWithBinary).find((engine) => engine.id === "cohere-metal")
    expect(metal?.available).toBe(true)
    expect(metal?.reason).toBeUndefined()
  })

  test("disables cohere-metal on a Mac without the binary", () => {
    const metal = probeEngines(macNoBinary).find((engine) => engine.id === "cohere-metal")
    expect(metal?.available).toBe(false)
    expect(metal?.reason).toContain("COHERE_METAL_BIN")
  })

  test("fixture is always available; API needs a key", () => {
    const none = probeEngines(linux)
    expect(none.find((engine) => engine.id === "fixture")?.available).toBe(true)
    expect(none.find((engine) => engine.id === "cohere-api")?.available).toBe(false)
    expect(none.find((engine) => engine.id === "cohere-api")?.reason).toContain("COHERE_API_KEY")

    const keyed = probeEngines(withKey)
    expect(keyed.find((engine) => engine.id === "cohere-api")?.available).toBe(true)
  })
})

describe("resolveEngine", () => {
  test("auto falls back to fixture when metal and API are missing", () => {
    expect(resolveEngine("auto", probeEngines(linux))).toBe("fixture")
  })

  test("auto prefers metal, then API, then fixture", () => {
    expect(resolveEngine("auto", probeEngines(macWithBinary))).toBe("cohere-metal")
    expect(resolveEngine("auto", probeEngines(withKey))).toBe("cohere-api")
    expect(
      resolveEngine(
        "auto",
        probeEngines({ ...macWithBinary, apiKey: "k" }),
      ),
    ).toBe("cohere-metal")
  })

  test("explicit unavailable engine throws the probe reason", () => {
    expect(() => resolveEngine("cohere-metal", probeEngines(linux))).toThrow(/Apple Silicon/)
    expect(() => resolveEngine("cohere-api", probeEngines(linux))).toThrow(/COHERE_API_KEY/)
  })

  test("explicit fixture always resolves", () => {
    expect(resolveEngine("fixture", probeEngines(linux))).toBe("fixture")
  })

  test("unknown engine is rejected", () => {
    expect(() => resolveEngine("whisper", probeEngines(linux))).toThrow(/Unknown engine/)
  })
})

describe("parseMetalOutput", () => {
  test("reads JSON text and words from cohere-metal --timestamps", () => {
    const parsed = parseMetalOutput(
      JSON.stringify({
        text: "hello world",
        words: [
          { text: "hello", start: 0.1, end: 0.4 },
          { text: "world", start: 0.4, end: 0.8 },
        ],
      }),
    )
    expect(parsed.text).toBe("hello world")
    expect(parsed.words).toHaveLength(2)
    expect(parsed.words[0]).toEqual({ text: "hello", start: 0.1, end: 0.4 })
  })

  test("falls back to plain text when JSON is missing", () => {
    expect(parseMetalOutput("just words")).toEqual({ text: "just words", words: [] })
  })
})
