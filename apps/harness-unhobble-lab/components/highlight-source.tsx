"use client";

import { cn } from "@/lib/utils";
import type { Finding } from "@/lib/types";

type Segment = {
  text: string;
  finding?: Finding;
};

function segmentsFor(source: string, findings: Finding[]): Segment[] {
  const ordered = [...findings].sort((a, b) => a.start - b.start || b.end - a.end);
  const used: Finding[] = [];
  for (const finding of ordered) {
    if (finding.start < 0 || finding.end > source.length || finding.start >= finding.end) continue;
    if (used.some((row) => row.start < finding.end && finding.start < row.end)) continue;
    used.push(finding);
  }
  used.sort((a, b) => a.start - b.start);
  const segments: Segment[] = [];
  let cursor = 0;
  for (const finding of used) {
    if (finding.start > cursor) {
      segments.push({ text: source.slice(cursor, finding.start) });
    }
    segments.push({ text: source.slice(finding.start, finding.end), finding });
    cursor = finding.end;
  }
  if (cursor < source.length) segments.push({ text: source.slice(cursor) });
  return segments;
}

const TINT: Record<Finding["severity"], string> = {
  high: "bg-destructive/20 text-foreground",
  medium: "bg-amber-200/70 text-foreground dark:bg-amber-500/25",
  low: "bg-muted text-foreground",
};

export function HighlightSource({
  source,
  findings,
  activeId,
  onSelect,
}: {
  source: string;
  findings: Finding[];
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const segments = segmentsFor(source, findings);
  if (!source.trim()) {
    return <p className="text-sm text-muted-foreground">Paste a harness or pick a fixture.</p>;
  }
  return (
    <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/30 p-3 font-mono text-xs leading-5">
      {segments.map((segment, index) => {
        if (!segment.finding) {
          return <span key={index}>{segment.text}</span>;
        }
        const active = segment.finding.id === activeId;
        return (
          <mark
            key={segment.finding.id}
            id={`span-${segment.finding.id}`}
            className={cn(
              "cursor-pointer rounded-sm px-0.5 [box-decoration-break:clone]",
              TINT[segment.finding.severity],
              active && "ring-2 ring-ring",
            )}
            title={segment.finding.title}
            onClick={() => onSelect(segment.finding!.id)}
          >
            {segment.text}
          </mark>
        );
      })}
    </pre>
  );
}
