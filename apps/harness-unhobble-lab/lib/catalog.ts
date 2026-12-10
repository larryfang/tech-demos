import type { RuleId, Severity } from "@/lib/types";

export type RuleInfo = {
  id: RuleId;
  title: string;
  severity: Severity;
  why: string;
  blogDelta: string;
};

export const RULE_CATALOG: Record<RuleId, RuleInfo> = {
  "verification-ritual": {
    id: "verification-ritual",
    title: "Verification ritual",
    severity: "high",
    why: "Frontier models already check finished work. Prescriptive “look it up again / double-check” rituals add extra tool calls without accuracy gains.",
    blogDelta: "~23% cost / ticket on the support-desk benchmark",
  },
  "redundant-review": {
    id: "redundant-review",
    title: "Redundant review steps",
    severity: "high",
    why: "A reviewer on every tool call or intermediate stage multiplies tokens. Run checks on finished work against completion criteria instead.",
    blogDelta: "~89% cost / ticket when a reviewer checked every tool call",
  },
  "reasoning-scaffold": {
    id: "reasoning-scaffold",
    title: "Reasoning scaffold",
    severity: "medium",
    why: "Scripted “think out loud” tags and dedicated think tools fight interleaved thinking. Asking the model to write out reasoning can even get the request declined.",
    blogDelta: "no accuracy gain; extra visible tokens",
  },
  "fixed-process": {
    id: "fixed-process",
    title: "Fixed process guidance",
    severity: "medium",
    why: "A fixed step count or required order decides the solution in advance. Give the goal and completion criteria; keep ordered steps only when order itself matters.",
    blogDelta: "Claude Code dropped >80% of fixed rules with no eval loss",
  },
  "narrow-tools": {
    id: "narrow-tools",
    title: "Narrow or overlapping tools",
    severity: "medium",
    why: "Single-purpose and overlapping tools cap how the model solves the problem. Prefer general tools with simple interfaces; keep a narrow tool only when it enforces a real boundary.",
    blogDelta: "overlapping lookups duplicate work",
  },
  "mandatory-delegation": {
    id: "mandatory-delegation",
    title: "Mis-calibrated sub-agents",
    severity: "high",
    why: "Required specialist delegation runs a second context and often repeats the same lookup. Offer sub-agents; do not mandate them.",
    blogDelta: "~55% cost / ticket when fact-finding had to be delegated",
  },
  "undersized-budget": {
    id: "undersized-budget",
    title: "Undersized token budget",
    severity: "high",
    why: "A budget sized for an older model stops work early. Claude may write hand-off notes nobody picks up instead of finishing the ticket.",
    blogDelta: "6k vs 40k tokens: 41% vs 100% late-shift resolve rate",
  },
  "no-clock": {
    id: "no-clock",
    title: "No sense of time",
    severity: "medium",
    why: "A timeout without a clock hides the resource signal. The model cannot pace work or keep sub-agents in parallel against elapsed time.",
    blogDelta: "Opus 5.5 is highly responsive when elapsed time is shown",
  },
  boosters: {
    id: "boosters",
    title: "Boosters",
    severity: "medium",
    why: "IMPORTANT / MUST / CRITICAL are uncalibrated effort signals. Control effort with the effort parameter instead of booster words.",
    blogDelta: "~11% cost / ticket for “be extra careful on every ticket”",
  },
};

export const COST_DISCLAIMER =
  "Simulated cost-per-ticket using the blog’s published deltas as multipliers. Not benchmark data — no tickets were run.";
