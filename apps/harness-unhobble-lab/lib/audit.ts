import { simulateCost } from "@/lib/cost";
import { detectFindings } from "@/lib/rules";
import { applySuggestions, unifiedPatch } from "@/lib/rewrite";
import type { AuditResult, Finding } from "@/lib/types";

export function runAudit(source: string, extra: Finding[] = []): AuditResult {
  const local = detectFindings(source);
  const seen = new Set(local.map((finding) => `${finding.ruleId}:${finding.start}:${finding.end}`));
  const merged = [...local];
  for (const finding of extra) {
    const key = `${finding.ruleId}:${finding.start}:${finding.end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(finding);
  }
  merged.sort((a, b) => a.start - b.start || a.ruleId.localeCompare(b.ruleId));
  const rewritten = applySuggestions(source, merged);
  return {
    findings: merged,
    rewritten,
    patch: unifiedPatch(source, rewritten),
    cost: simulateCost(merged.map((finding) => finding.ruleId)),
  };
}
