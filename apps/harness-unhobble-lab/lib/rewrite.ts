import { createPatch } from "diff";
import type { Finding } from "@/lib/types";

const SEVERITY_RANK = { high: 3, medium: 2, low: 1 } as const;

function overlaps(a: Finding, b: Finding): boolean {
  return a.start < b.end && b.start < a.end;
}

export function pickRewriteSet(findings: Finding[]): Finding[] {
  const ranked = [...findings].sort((a, b) => {
    const severity = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (severity) return severity;
    return b.end - b.start - (a.end - a.start);
  });
  const picked: Finding[] = [];
  for (const finding of ranked) {
    if (picked.some((row) => overlaps(row, finding))) continue;
    picked.push(finding);
  }
  return picked.sort((a, b) => b.start - a.start);
}

export function applySuggestions(source: string, findings: Finding[]): string {
  let next = source;
  for (const finding of pickRewriteSet(findings)) {
    if (finding.start < 0 || finding.end > next.length || finding.start >= finding.end) continue;
    next = `${next.slice(0, finding.start)}${finding.suggestion}${next.slice(finding.end)}`;
  }
  return next;
}

export function unifiedPatch(original: string, rewritten: string, filename = "harness"): string {
  return createPatch(filename, original, rewritten, "hobbled", "unhobbled", { context: 3 });
}
