import { RULE_CATALOG } from "@/lib/catalog";
import type { Finding, FindingSource, RuleId } from "@/lib/types";

type Draft = Omit<Finding, "id" | "source">;

const DOMAIN_TOKENS = [
  "order",
  "ticket",
  "refund",
  "message",
  "chat",
  "email",
  "shipment",
  "inventory",
  "customer",
] as const;

const CLOCK_RE =
  /\b(clock\s*:|elapsed_time\s*:|elapsed_seconds|current_time\s*:|wall[_-]?clock\s*:|now_iso|show(?:s|ing)? elapsed time)\b/i;
const TIME_LIMIT_RE =
  /\b(timeout_seconds|timeout|time_limit|max_duration|time_budget|deadline|shift_minutes)\s*[:=]?\s*\d+/i;
const BUDGET_RE =
  /\b(?:max_tokens|max_output_tokens|token_budget|tokens_budget)\s*[:=]\s*([0-9]{1,7})\b|\b([0-9]{1,3}(?:,[0-9]{3})|[0-9]{3,7})[-\s]tokens?\b/gi;

function pushFinding(out: Draft[], source: string, ruleId: RuleId, start: number, end: number, suggestion: string) {
  if (start < 0 || end <= start || end > source.length) return;
  const info = RULE_CATALOG[ruleId];
  out.push({
    ruleId,
    title: info.title,
    severity: info.severity,
    start,
    end,
    evidence: source.slice(start, end),
    why: `${info.why} (${info.blogDelta}.)`,
    suggestion,
  });
}

function eachMatch(source: string, re: RegExp, fn: (match: RegExpExecArray) => void) {
  const copy = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  let match: RegExpExecArray | null;
  while ((match = copy.exec(source))) {
    fn(match);
    if (match[0].length === 0) copy.lastIndex += 1;
  }
}

function pushLine(out: Draft[], source: string, ruleId: RuleId, index: number, suggestion: string) {
  const span = lineContaining(source, index);
  pushFinding(out, source, ruleId, span.start, span.end, suggestion);
}

function lineContaining(source: string, index: number): { start: number; end: number } {
  const start = source.lastIndexOf("\n", index - 1) + 1;
  const newline = source.indexOf("\n", index);
  const end = newline < 0 ? source.length : newline;
  return { start, end };
}

function toolsRegion(source: string): { text: string; offset: number } | null {
  const match = /["']?tools["']?\s*:/i.exec(source);
  if (!match) return null;
  return { text: source.slice(match.index), offset: match.index };
}

type ToolHit = {
  name: string;
  description: string;
  start: number;
  end: number;
};

function extractTools(source: string): ToolHit[] {
  const region = toolsRegion(source);
  if (!region) return [];
  const hits: ToolHit[] = [];
  eachMatch(
    region.text,
    /(?:-\s*)?(?:"name"|name)\s*:\s*"?([A-Za-z][A-Za-z0-9_-]*)"?/g,
    (match) => {
      const name = match[1];
      if (!name || name === "tools") return;
      const start = region.offset + (match.index ?? 0);
      const end = start + match[0].length;
      const after = region.text.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 280);
      const descMatch = /description\s*:\s*"([^"]*)"/i.exec(after) ?? /description\s*:\s*([^\n]+)/i.exec(after);
      hits.push({
        name,
        description: descMatch?.[1]?.trim() ?? "",
        start,
        end,
      });
    },
  );
  return hits;
}

function domainTokens(value: string): string[] {
  const parts = value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return DOMAIN_TOKENS.filter((token) => parts.includes(token));
}

function verificationRitual(source: string, out: Draft[]) {
  eachMatch(
    source,
    /(?:after any [^.?\n]{0,80},\s*)?look (?:the )?\w+ up again(?: to double-check your work)?|double-check(?: your work| the diff)?|re-verify|verify again|confirm twice|check your work/gi,
    (match) => {
      pushLine(
        out,
        source,
        "verification-ritual",
        match.index ?? 0,
        "Check finished work once against completion criteria. Do not add a lookup or confirm ritual after every action.",
      );
    },
  );
}

function redundantReview(source: string, out: Draft[]) {
  eachMatch(
    source,
    /after each tool call[\s\S]{0,120}?reviewer agent|after_every_tool_call\s*:\s*true|reviewer that checks every tool|review every (?:tool call|step)|evaluator after each|send the transcript to the reviewer/gi,
    (match) => {
      pushLine(
        out,
        source,
        "redundant-review",
        match.index ?? 0,
        'review:\n  on_completion: true\n  instruction: "Check the finished work against completion criteria once."',
      );
    },
  );
}

function reasoningScaffold(source: string, out: Draft[]) {
  eachMatch(
    source,
    /think out loud[\s\S]{0,40}<\/?thinking>|<\/?thinking>|write out your reasoning|brainstorm in <thinking>|dedicated think tool|name:\s*think\b/gi,
    (match) => {
      const suggestion = /name:\s*think/i.test(match[0])
        ? "  - name: shell"
        : "Reason between tool calls with interleaved thinking. Do not script visible reasoning tags.";
      pushLine(out, source, "reasoning-scaffold", match.index ?? 0, suggestion);
    },
  );
}

function fixedProcess(source: string, out: Draft[]) {
  eachMatch(
    source,
    /follow these exact \d+ steps[\s\S]{0,80}order|do not skip steps|complete all \d+ sprints in this exact order|fixed_sprints:\s*\d+|require_order:\s*true/gi,
    (match) => {
      pushLine(
        out,
        source,
        "fixed-process",
        match.index ?? 0,
        "Give the goal, why it matters, and completion criteria. Prescribe steps only when order or completeness is required.",
      );
    },
  );
}

function narrowTools(source: string, out: Draft[]) {
  const tools = extractTools(source);
  const groups = new Map<string, ToolHit[]>();
  for (const tool of tools) {
    const tokens = new Set([...domainTokens(tool.name), ...domainTokens(tool.description)]);
    for (const token of tokens) {
      const list = groups.get(token) ?? [];
      list.push(tool);
      groups.set(token, list);
    }
  }
  const seen = new Set<string>();
  for (const [token, list] of groups) {
    const unique = [...new Map(list.map((tool) => [tool.name, tool])).values()];
    if (unique.length < 2) continue;
    const key = unique
      .map((tool) => tool.name)
      .sort()
      .join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    const first = unique[0];
    const names = unique.map((tool) => tool.name).join(", ");
    pushFinding(
      out,
      source,
      "narrow-tools",
      first.start,
      first.end,
      `Replace overlapping ${token} tools (${names}) with one general tool (for example a database or shell interface).`,
    );
  }
}

function mandatoryDelegation(source: string, out: Draft[]) {
  eachMatch(
    source,
    /(?:you )?MUST always delegate[\s\S]{0,80}sub-agent|always delegate fact-finding|must delegate|required to (?:delegate|spawn a sub-agent)|do not look up \w+ yourself/gi,
    (match) => {
      pushLine(
        out,
        source,
        "mandatory-delegation",
        match.index ?? 0,
        "A specialist sub-agent may be offered. Delegate only when a separate context is worth the cost; do not require it.",
      );
    },
  );
}

function parseBudgetValue(raw: string): number {
  return Number(raw.replace(/,/g, ""));
}

function undersizedBudget(source: string, out: Draft[]) {
  eachMatch(source, BUDGET_RE, (match) => {
    const raw = match[1] ?? match[2];
    if (!raw) return;
    const value = parseBudgetValue(raw);
    if (!Number.isFinite(value) || value >= 10000) return;
    pushFinding(
      out,
      source,
      "undersized-budget",
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      match[0].replace(String(raw), "40000"),
    );
  });
}

function noClock(source: string, out: Draft[]) {
  if (CLOCK_RE.test(source)) return;
  const match = TIME_LIMIT_RE.exec(source);
  if (!match) return;
  const span = lineContaining(source, match.index);
  pushFinding(
    out,
    source,
    "no-clock",
    span.start,
    span.end,
    `${source.slice(span.start, span.end).trimEnd()}\nclock: elapsed_seconds  # show elapsed time against the limit`,
  );
}

function boosters(source: string, out: Draft[]) {
  eachMatch(source, /\b(IMPORTANT|MUST|CRITICAL|ALWAYS)\b/g, (match) => {
    const word = match[1];
    const span = lineContaining(source, match.index ?? 0);
    const line = source.slice(span.start, span.end);
    const stripped = line
      .replace(/\b(IMPORTANT|MUST|CRITICAL|ALWAYS)\b:?/g, "")
      .replace(/\s{2,}/g, " ")
      .replace(/^\s*:\s*/, "")
      .trim();
    const suggestion =
      stripped.length > 0
        ? `${stripped.replace(/\.$/, "")}. Control effort with the effort parameter instead of ${word}.`
        : `Control effort with the effort parameter instead of ${word}.`;
    pushFinding(out, source, "boosters", span.start, span.end, suggestion);
  });
}

const DETECTORS = [
  verificationRitual,
  redundantReview,
  reasoningScaffold,
  fixedProcess,
  narrowTools,
  mandatoryDelegation,
  undersizedBudget,
  noClock,
  boosters,
];

export function detectFindings(source: string, origin: FindingSource = "local"): Finding[] {
  if (!source.trim()) return [];
  const drafts: Draft[] = [];
  for (const detect of DETECTORS) detect(source, drafts);

  const counts = new Map<string, number>();
  const findings: Finding[] = [];
  const seenSpans = new Set<string>();
  for (const draft of drafts) {
    const spanKey = `${draft.ruleId}:${draft.start}:${draft.end}:${draft.evidence}`;
    if (seenSpans.has(spanKey)) continue;
    seenSpans.add(spanKey);
    const n = counts.get(draft.ruleId) ?? 0;
    counts.set(draft.ruleId, n + 1);
    findings.push({
      ...draft,
      id: `${origin}:${draft.ruleId}:${n}`,
      source: origin,
    });
  }
  return findings.sort((a, b) => a.start - b.start || a.ruleId.localeCompare(b.ruleId));
}
