import { describe, expect, test } from "bun:test"
import { DEFAULT_BOTS } from "../fixtures/bots.ts"
import { MOCK_ISSUES } from "../fixtures/issues.ts"
import { routeIssue } from "./router.ts"

function issue(id: string) {
  const found = MOCK_ISSUES.find((row) => row.id === id)
  if (!found) throw new Error(id)
  return found
}

describe("routeIssue", () => {
  test("routes empty-cart 500 to Harbor on claude-code:sonnet", () => {
    const decision = routeIssue(issue("gh-412"), DEFAULT_BOTS)
    expect(decision.botId).toBe("harbor")
    expect(decision.modelRoute).toBe("claude-code:sonnet")
    expect(decision.overridden).toBe(false)
    expect(decision.fallback).toBe(false)
    expect(decision.matches.some((m) => m.kind === "label" && m.pattern === "backend")).toBe(true)
    expect(decision.matches.some((m) => m.kind === "keyword" && m.pattern === "checkout")).toBe(true)
    expect(decision.matches.some((m) => m.kind === "path" && m.pattern === "src/api")).toBe(true)
    expect(decision.summary).toContain("Harbor")
    expect(decision.summary).toContain("claude-code:sonnet")
  })

  test("routes the 375px hero wrap to Reef on grok", () => {
    const decision = routeIssue(issue("lin-207"), DEFAULT_BOTS)
    expect(decision.botId).toBe("reef")
    expect(decision.modelRoute).toBe("grok")
    expect(decision.matches.some((m) => m.pattern === "viewport")).toBe(true)
    expect(decision.matches.some((m) => m.pattern === "src/components")).toBe(true)
  })

  test("routes README worktree docs to Kelp on codex:gpt", () => {
    const decision = routeIssue(issue("gh-418"), DEFAULT_BOTS)
    expect(decision.botId).toBe("kelp")
    expect(decision.modelRoute).toBe("codex:gpt")
    expect(decision.matches.some((m) => m.pattern === "docs")).toBe(true)
    expect(decision.matches.some((m) => m.pattern === "README.md")).toBe(true)
  })

  test("routes tax unit tests to Kelp", () => {
    const decision = routeIssue(issue("lin-221"), DEFAULT_BOTS)
    expect(decision.botId).toBe("kelp")
    expect(decision.matches.some((m) => m.pattern === "tests")).toBe(true)
    expect(decision.matches.some((m) => m.pattern === ".test.ts")).toBe(true)
  })

  test("mixed frontend toast still beats Harbor on score", () => {
    const decision = routeIssue(issue("gh-430"), DEFAULT_BOTS)
    expect(decision.botId).toBe("reef")
    const harbor = decision.scores.find((row) => row.botId === "harbor")
    const reef = decision.scores.find((row) => row.botId === "reef")
    expect(reef?.score ?? 0).toBeGreaterThan(harbor?.score ?? 0)
  })

  test("manual override wins even when another bot scored higher", () => {
    const decision = routeIssue(issue("gh-412"), DEFAULT_BOTS, "kelp")
    expect(decision.botId).toBe("kelp")
    expect(decision.overridden).toBe(true)
    expect(decision.modelRoute).toBe("codex:gpt")
    expect(decision.summary).toContain("Manual override")
  })

  test("unknown override throws", () => {
    expect(() => routeIssue(issue("gh-412"), DEFAULT_BOTS, "ghost")).toThrow(
      "Unknown bot override",
    )
  })

  test("no matching rules fall back to the first named bot", () => {
    const stray = {
      id: "stray",
      source: "github" as const,
      key: "GH-0",
      title: "Paint the buoy",
      body: "No useful hints.",
      labels: ["chore"],
      paths: ["assets/buoy.png"],
    }
    const decision = routeIssue(stray, DEFAULT_BOTS)
    expect(decision.fallback).toBe(true)
    expect(decision.botId).toBe("harbor")
    expect(decision.score).toBe(0)
    expect(decision.summary).toContain("Fallback")
  })
})
