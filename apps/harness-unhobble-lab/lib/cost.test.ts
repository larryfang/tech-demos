import { describe, expect, test } from "bun:test";
import { BASE_TICKET, RULE_IMPACT, simulateCost } from "@/lib/cost";
import { runAudit } from "@/lib/audit";
import { getFixture } from "@/lib/fixtures";

describe("simulateCost", () => {
  test("no rules matches the base ticket", () => {
    const cost = simulateCost([]);
    expect(cost.before.tokens).toBe(BASE_TICKET.tokens);
    expect(cost.before.turns).toBe(BASE_TICKET.turns);
    expect(cost.after.tokens).toBe(BASE_TICKET.tokens);
    expect(cost.savingsPct).toBe(0);
    expect(cost.disclaimer.toLowerCase()).toContain("simulated");
  });

  test("boosters alone add about 11% tokens and one turn", () => {
    const cost = simulateCost(["boosters"]);
    expect(cost.before.tokens).toBe(Math.round(BASE_TICKET.tokens * RULE_IMPACT.boosters.tokenMult));
    expect(cost.before.turns).toBe(BASE_TICKET.turns + 1);
    expect(cost.after.tokens).toBe(BASE_TICKET.tokens);
    expect(cost.savingsPct).toBeGreaterThan(9);
    expect(cost.savingsPct).toBeLessThan(12);
  });

  test("verification ritual uses the 1.23 multiplier", () => {
    const cost = simulateCost(["verification-ritual"]);
    expect(cost.before.tokens).toBe(Math.round(BASE_TICKET.tokens * 1.23));
  });

  test("redundant review is the largest single multiplier", () => {
    const review = simulateCost(["redundant-review"]);
    const ritual = simulateCost(["verification-ritual"]);
    expect(review.before.tokens).toBeGreaterThan(ritual.before.tokens);
    expect(review.before.turns).toBe(BASE_TICKET.turns + 5);
  });

  test("unique rule ids compound; duplicates do not", () => {
    const once = simulateCost(["boosters", "verification-ritual"]);
    const twice = simulateCost(["boosters", "boosters", "verification-ritual"]);
    expect(once.before.tokens).toBe(twice.before.tokens);
    expect(once.before.turns).toBe(twice.before.turns);
    expect(once.before.tokens).toBe(
      Math.round(BASE_TICKET.tokens * RULE_IMPACT.boosters.tokenMult * RULE_IMPACT["verification-ritual"].tokenMult),
    );
  });

  test("is deterministic", () => {
    const a = simulateCost(["narrow-tools", "no-clock"]);
    const b = simulateCost(["narrow-tools", "no-clock"]);
    expect(a).toEqual(b);
  });
});

describe("fixture cost model", () => {
  test("support-desk simulated savings is in the blog's 11–89% band", () => {
    const result = runAudit(getFixture("support-desk")?.source ?? "");
    expect(result.cost.savingsPct).toBeGreaterThanOrEqual(11);
    expect(result.cost.savingsPct).toBeLessThanOrEqual(89);
    expect(result.cost.disclaimer).toContain("Not benchmark data");
  });
});
