import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { LaneView } from "@/lib/run-state"

function statusVariant(status: LaneView["status"]) {
  if (status === "done") return "default" as const
  if (status === "cancelled" || status === "budget_exhausted") return "destructive" as const
  if (status === "stalling") return "secondary" as const
  if (status === "running") return "secondary" as const
  return "outline" as const
}

function statusLabel(status: LaneView["status"]) {
  if (status === "budget_exhausted") return "budget"
  return status
}

export function LaneCard({
  lane,
  onStall,
}: {
  lane: LaneView
  onStall: (laneId: string) => void
}) {
  const terminal =
    lane.status === "done" ||
    lane.status === "cancelled" ||
    lane.status === "budget_exhausted"
  const ratio = lane.stepBudget === 0 ? 0 : Math.min(1, lane.stepsUsed / lane.stepBudget)

  return (
    <Card className="min-w-0" data-lane={lane.id}>
      <CardHeader className="border-b">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
              {lane.id}
            </p>
            <CardTitle className="text-sm leading-snug">{lane.title}</CardTitle>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <Badge variant={statusVariant(lane.status)} data-status={lane.status}>
              {statusLabel(lane.status)}
            </Badge>
            <Button
              size="xs"
              variant="outline"
              disabled={terminal || lane.status === "queued" || lane.status === "stalling"}
              onClick={() => onStall(lane.id)}
            >
              Stall
            </Button>
          </div>
        </div>
        <div className="mt-3">
          <div className="mb-1 flex items-baseline justify-between font-mono text-xs">
            <span className="text-muted-foreground">search budget</span>
            <span data-budget={`${lane.stepsUsed}/${lane.stepBudget}`}>
              {lane.stepsUsed}/{lane.stepBudget}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-[width] duration-300"
              style={{ width: `${ratio * 100}%` }}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-3">
        <ScrollArea className="h-72 pr-2">
          <ol className="space-y-2 text-xs leading-5">
            {lane.steps.length === 0 ? (
              <li className="text-muted-foreground">Waiting for the lead to dispatch…</li>
            ) : null}
            {lane.steps.map((step) => (
              <li key={`${lane.id}-${step.used}`} className="rounded-md bg-muted/70 px-2 py-1.5">
                <p className="font-mono text-[11px] text-muted-foreground">
                  {step.used}/{lane.stepBudget} · {step.action}
                </p>
                {step.query ? <p className="mt-0.5">{step.query}</p> : null}
              </li>
            ))}
            {lane.findings.map((finding) => (
              <li
                key={finding.id}
                className="rounded-md border border-border px-2 py-1.5"
                data-finding={finding.id}
              >
                <p>{finding.text}</p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  quote {finding.quoteId}
                </p>
              </li>
            ))}
            {lane.quotes.map((quote) => (
              <li
                key={quote.id}
                id={`quote-${quote.id}`}
                className="border-l-2 border-primary/40 pl-2 text-muted-foreground italic"
              >
                “{quote.text}”
              </li>
            ))}
          </ol>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
