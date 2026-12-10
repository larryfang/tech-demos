import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { MockIssue } from "@/types"

type Props = {
  issues: MockIssue[]
  selectedId: string
  onSelect: (id: string) => void
}

export function IssuePicker({ issues, selectedId, onSelect }: Props) {
  return (
    <Card size="sm">
      <CardHeader className="border-b">
        <CardTitle>Mock issues</CardTitle>
        <p className="text-xs text-muted-foreground">
          Invented GitHub / Linear fixtures. No sign-in.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 pt-3">
        {issues.map((issue) => {
          const active = issue.id === selectedId
          return (
            <button
              key={issue.id}
              type="button"
              onClick={() => onSelect(issue.id)}
              data-testid={`issue-${issue.id}`}
              className={cn(
                "rounded-lg border px-3 py-2 text-left transition-colors",
                active
                  ? "border-foreground/40 bg-muted"
                  : "border-border hover:bg-muted/50",
              )}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{issue.key}</Badge>
                <Badge variant="secondary">{issue.source}</Badge>
                {issue.labels.map((label) => (
                  <Badge key={label} variant="ghost">
                    {label}
                  </Badge>
                ))}
              </div>
              <p className="mt-1 text-sm font-medium leading-snug">
                {issue.title}
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                {issue.paths.join(" · ")}
              </p>
            </button>
          )
        })}
      </CardContent>
    </Card>
  )
}
