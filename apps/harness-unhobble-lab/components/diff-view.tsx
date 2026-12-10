"use client";

import { cn } from "@/lib/utils";

export function DiffView({ patch }: { patch: string }) {
  const lines = patch.split("\n");
  return (
    <pre className="max-h-80 overflow-auto rounded-lg bg-muted/30 p-3 font-mono text-[11px] leading-5">
      {lines.map((line, index) => {
        const tone =
          line.startsWith("+") && !line.startsWith("+++")
            ? "text-emerald-700 dark:text-emerald-400"
            : line.startsWith("-") && !line.startsWith("---")
              ? "text-red-700 dark:text-red-400"
              : line.startsWith("@@")
                ? "text-sky-700 dark:text-sky-400"
                : "text-muted-foreground";
        return (
          <div key={index} className={cn("whitespace-pre-wrap", tone)}>
            {line.length > 0 ? line : " "}
          </div>
        );
      })}
    </pre>
  );
}
