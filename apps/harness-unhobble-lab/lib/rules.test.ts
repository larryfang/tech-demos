import { describe, expect, test } from "bun:test";
import { runAudit } from "@/lib/audit";
import { FIXTURES, getFixture } from "@/lib/fixtures";
import { detectFindings } from "@/lib/rules";
import { applySuggestions, unifiedPatch } from "@/lib/rewrite";
import type { RuleId } from "@/lib/types";

function ids(source: string): RuleId[] {
  return [...new Set(detectFindings(source).map((finding) => finding.ruleId))].sort();
}

describe("detectFindings", () => {
  test("empty input has no findings", () => {
    expect(detectFindings("")).toEqual([]);
    expect(detectFindings("   \n")).toEqual([]);
  });

  test("evidence spans match the source", () => {
    const source = getFixture("support-desk")?.source ?? "";
    for (const finding of detectFindings(source)) {
      expect(source.slice(finding.start, finding.end)).toBe(finding.evidence);
    }
  });

  test("support-desk fixture hits ritual, boosters, delegation, scaffold, fixed process", () => {
    const found = ids(getFixture("support-desk")?.source ?? "");
    expect(found).toContain("verification-ritual");
    expect(found).toContain("boosters");
    expect(found).toContain("mandatory-delegation");
    expect(found).toContain("reasoning-scaffold");
    expect(found).toContain("fixed-process");
  });

  test("coding harness hits budget, clock, review, fixed process, scaffold", () => {
    const found = ids(getFixture("coding-harness")?.source ?? "");
    expect(found).toContain("undersized-budget");
    expect(found).toContain("no-clock");
    expect(found).toContain("redundant-review");
    expect(found).toContain("fixed-process");
    expect(found).toContain("reasoning-scaffold");
  });

  test("coding harness does not flag no-clock when a clock is present", () => {
    const source = `${getFixture("coding-harness")?.source ?? ""}\nclock: elapsed_seconds\n`;
    expect(ids(source)).not.toContain("no-clock");
  });

  test("overlapping tools flags narrow-tools", () => {
    const found = ids(getFixture("overlapping-tools")?.source ?? "");
    expect(found).toContain("narrow-tools");
    expect(found.filter((id) => id === "narrow-tools").length).toBeGreaterThanOrEqual(1);
  });

  test("booster-heavy prompt flags boosters and a verification ritual", () => {
    const found = ids(getFixture("booster-heavy")?.source ?? "");
    expect(found).toContain("boosters");
    expect(found).toContain("verification-ritual");
  });

  test("clean prompt is quiet", () => {
    const source = `You are a support-desk agent.
Goal: resolve the ticket.
Completion criteria: the customer has a correct status or refund.
A specialist sub-agent is available if a separate context would help.
Tools: a shop SQL database and a shell.
clock: elapsed_seconds
max_tokens: 40000
`;
    expect(detectFindings(source)).toEqual([]);
  });
});

describe("rewrites", () => {
  test("applying suggestions changes the support-desk prompt", () => {
    const source = getFixture("support-desk")?.source ?? "";
    const findings = detectFindings(source);
    const rewritten = applySuggestions(source, findings);
    expect(rewritten).not.toBe(source);
    expect(rewritten.toLowerCase()).not.toContain("double-check your work");
    expect(rewritten).not.toContain("tags before every tool call");
    expect(rewritten).not.toMatch(/it\.\. /);
  });

  test("unified patch has headers", () => {
    const patch = unifiedPatch("alpha\n", "beta\n", "demo");
    expect(patch).toContain("--- demo");
    expect(patch).toContain("+++ demo");
    expect(patch).toContain("-alpha");
    expect(patch).toContain("+beta");
  });
});

describe("runAudit", () => {
  test("every seeded fixture produces findings and a patch", () => {
    for (const fixture of FIXTURES) {
      const result = runAudit(fixture.source);
      expect(result.findings.length).toBeGreaterThan(0);
      expect(result.patch).toContain("@@");
      expect(result.cost.before.tokens).toBeGreaterThan(result.cost.after.tokens);
    }
  });
});
