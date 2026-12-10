import { COST_DISCLAIMER } from "@/lib/catalog";
import type { CostSimulation, RuleId, TicketCost } from "@/lib/types";

export const BASE_TICKET: TicketCost = {
  tokens: 4200,
  turns: 5,
  usd: 0,
};

export const USD_PER_MILLION_TOKENS = 3;

export const RULE_IMPACT: Record<RuleId, { tokenMult: number; extraTurns: number }> = {
  "verification-ritual": { tokenMult: 1.23, extraTurns: 1 },
  "redundant-review": { tokenMult: 1.89, extraTurns: 5 },
  "reasoning-scaffold": { tokenMult: 1.16, extraTurns: 1 },
  "fixed-process": { tokenMult: 1.14, extraTurns: 1 },
  "narrow-tools": { tokenMult: 1.2, extraTurns: 1 },
  "mandatory-delegation": { tokenMult: 1.55, extraTurns: 3 },
  "undersized-budget": { tokenMult: 1.08, extraTurns: 0 },
  "no-clock": { tokenMult: 1.12, extraTurns: 1 },
  boosters: { tokenMult: 1.11, extraTurns: 1 },
};

function money(tokens: number): number {
  return Number(((tokens / 1_000_000) * USD_PER_MILLION_TOKENS).toFixed(4));
}

function withMoney(tokens: number, turns: number): TicketCost {
  return { tokens, turns, usd: money(tokens) };
}

export function simulateCost(ruleIds: Iterable<RuleId>): CostSimulation {
  const unique = [...new Set(ruleIds)];
  let tokens = BASE_TICKET.tokens;
  let turns = BASE_TICKET.turns;
  for (const id of unique) {
    const impact = RULE_IMPACT[id];
    tokens *= impact.tokenMult;
    turns += impact.extraTurns;
  }
  const before = withMoney(Math.round(tokens), turns);
  const after = withMoney(BASE_TICKET.tokens, BASE_TICKET.turns);
  const savingsPct =
    before.tokens === 0 ? 0 : Number((((before.tokens - after.tokens) / before.tokens) * 100).toFixed(1));
  return {
    before,
    after,
    savingsPct,
    ruleIds: unique,
    disclaimer: COST_DISCLAIMER,
  };
}
