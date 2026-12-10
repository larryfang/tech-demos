import { RULE_CATALOG } from "@/lib/catalog";
import { RULE_IDS, type Finding, type RuleId } from "@/lib/types";

const RULE_SET = new Set<string>(RULE_IDS);

export const AI_AUDIT_SYSTEM = `You audit agent harnesses for anti-patterns from the "Unhobbling agent harnesses" taxonomy.
Return ONLY a JSON array. Each item:
{
  "ruleId": one of ${RULE_IDS.join("|")},
  "start": integer offset into the source (inclusive),
  "end": integer offset (exclusive),
  "evidence": exact substring,
  "why": one sentence,
  "suggestion": replacement text for that span
}
Offsets must be honest. Invent nothing about customers. If nothing extra is wrong, return [].`;

function asRuleId(value: unknown): RuleId | null {
  return typeof value === "string" && RULE_SET.has(value) ? (value as RuleId) : null;
}

export function parseAiFindings(raw: string, source: string): Finding[] {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced?.[1] ?? raw).trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    const start = body.indexOf("[");
    const end = body.lastIndexOf("]");
    if (start < 0 || end <= start) return [];
    try {
      parsed = JSON.parse(body.slice(start, end + 1));
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const findings: Finding[] = [];
  parsed.forEach((row, index) => {
    if (!row || typeof row !== "object") return;
    const record = row as Record<string, unknown>;
    const ruleId = asRuleId(record.ruleId);
    if (!ruleId) return;
    const start = Number(record.start);
    const end = Number(record.end);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > source.length || end <= start) {
      return;
    }
    const evidence = source.slice(start, end);
    const info = RULE_CATALOG[ruleId];
    findings.push({
      id: `ai:${ruleId}:${index}`,
      ruleId,
      title: info.title,
      severity: info.severity,
      start,
      end,
      evidence,
      why: typeof record.why === "string" && record.why.trim() ? record.why.trim() : info.why,
      suggestion:
        typeof record.suggestion === "string" && record.suggestion.length > 0
          ? record.suggestion
          : "Remove this hobble; give the goal and completion criteria instead.",
      source: "ai",
    });
  });
  return findings;
}

export async function requestAiFindings(source: string): Promise<Finding[]> {
  const { anthropicConfig } = await import("@/lib/live");
  const config = anthropicConfig();
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2048,
      system: AI_AUDIT_SYSTEM,
      messages: [
        {
          role: "user",
          content: `Source to audit:\n\n${source}`,
        },
      ],
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Claude API ${response.status}: ${detail.slice(0, 240)}`);
  }
  const payload = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const text = payload.content?.filter((block) => block.type === "text").map((block) => block.text ?? "").join("\n") ?? "";
  return parseAiFindings(text, source);
}
