import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import type { Task } from "@/types"

type Props = {
  tasks: Task[]
  selectedId: string | null
  onSelect: (id: string) => void
  onCleanup: (id: string) => void
}

export function FleetBoard({
  tasks,
  selectedId,
  onSelect,
  onCleanup,
}: Props) {
  return (
    <Card size="sm" data-testid="fleet-board">
      <CardHeader className="border-b">
        <CardTitle>Board</CardTitle>
        <p className="text-xs text-muted-foreground">
          One worktree per task. Remove when you are done.
        </p>
      </CardHeader>
      <CardContent className="pt-3">
        <ScrollArea className="h-72">
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tasks yet.</p>
          ) : (
            <ul className="space-y-2">
              {tasks.map((task) => {
                const active = task.id === selectedId
                return (
                  <li
                    key={task.id}
                    className={cn(
                      "rounded-lg border p-2",
                      active ? "border-foreground/40 bg-muted" : "border-border",
                    )}
                  >
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => onSelect(task.id)}
                      data-testid={`task-${task.id}`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{task.issueKey}</Badge>
                        <Badge>{task.botName}</Badge>
                        <Badge variant="secondary">{task.status}</Badge>
                      </div>
                      <p className="mt-1 truncate text-xs">{task.issueTitle}</p>
                      <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                        {task.branch || "branch pending"}
                      </p>
                    </button>
                    {task.status !== "cleaned" ? (
                      <Button
                        variant="outline"
                        size="xs"
                        className="mt-2"
                        onClick={() => onCleanup(task.id)}
                        data-testid={`cleanup-${task.id}`}
                      >
                        Remove worktree
                      </Button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
