export const RULE_IDS = [
  "verification-ritual",
  "redundant-review",
  "reasoning-scaffold",
  "fixed-process",
  "narrow-tools",
  "mandatory-delegation",
  "undersized-budget",
  "no-clock",
  "boosters",
] as const;

export type RuleId = (typeof RULE_IDS)[number];

export type Severity = "high" | "medium" | "low";

export type FindingSource = "local" | "ai";

export type Finding = {
  id: string;
  ruleId: RuleId;
  title: string;
  severity: Severity;
  start: number;
  end: number;
  evidence: string;
  why: string;
  suggestion: string;
  source: FindingSource;
};

export type TicketCost = {
  tokens: number;
  turns: number;
  usd: number;
};

export type CostSimulation = {
  before: TicketCost;
  after: TicketCost;
  savingsPct: number;
  ruleIds: RuleId[];
  disclaimer: string;
};

export type AuditResult = {
  findings: Finding[];
  rewritten: string;
  patch: string;
  cost: CostSimulation;
};

export type StatusResponse = {
  liveAvailable: boolean;
  mode: "live-ready" | "offline";
};

export type AiAuditResponse =
  | {
      ok: true;
      liveAvailable: true;
      findings: Finding[];
    }
  | {
      ok: false;
      liveAvailable: boolean;
      error: string;
    };
