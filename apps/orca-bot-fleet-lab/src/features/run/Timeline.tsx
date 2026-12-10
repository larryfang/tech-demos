import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Task } from "@/types"

type Props = {
  task: Task | null
}

function clock(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

export function Timeline({ task }: Props) {
  return (
    <Card size="sm" className="min-h-64" data-testid="timeline">
      <CardHeader className="border-b">
        <CardTitle>Run timeline</CardTitle>
        <p className="text-xs text-muted-foreground">
          {task
            ? `${task.issueKey} · ${task.botName} · ${task.status}`
            : "Dispatch an issue to start a run."}
        </p>
      </CardHeader>
      <CardContent className="pt-3">
        <ScrollArea className="h-64">
          {task ? (
            <ol className="space-y-2">
              {task.events.map((event) => (
                <li
                  key={event.id}
                  className="grid grid-cols-[4.5rem_5.5rem_1fr] gap-2 font-mono text-[11px] leading-snug"
                  data-kind={event.kind}
                >
                  <span className="text-muted-foreground">{clock(event.at)}</span>
                  <span className="text-foreground/80">{event.kind}</span>
                  <span>{event.message}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">No active run.</p>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
