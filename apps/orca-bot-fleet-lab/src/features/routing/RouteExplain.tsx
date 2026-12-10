import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Bot, RouteDecision } from "@/types"

type Props = {
  decision: RouteDecision | null
  bots: Bot[]
  overrideBotId: string
  onOverride: (botId: string) => void
  onDispatch: () => void
  dispatching: boolean
}

export function RouteExplain({
  decision,
  bots,
  overrideBotId,
  onOverride,
  onDispatch,
  dispatching,
}: Props) {
  const max = Math.max(1, ...(decision?.scores.map((row) => row.score) ?? [1]))

  return (
    <Card size="sm" data-testid="route-explain">
      <CardHeader className="border-b">
        <CardTitle>Why this bot</CardTitle>
        <p className="text-xs text-muted-foreground">
          Labels, keywords, and paths — scored in the open.
        </p>
      </CardHeader>
      <CardContent className="space-y-4 pt-3">
        {decision ? (
          <>
            <p className="text-sm leading-relaxed" data-testid="route-summary">
              {decision.summary}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{decision.botName}</Badge>
              <Badge variant="outline" className="font-mono">
                {decision.modelRoute}
              </Badge>
              {decision.overridden ? (
                <Badge variant="secondary">override</Badge>
              ) : null}
              {decision.fallback ? (
                <Badge variant="secondary">fallback</Badge>
              ) : null}
              <span className="text-xs text-muted-foreground">
                score {decision.score}
              </span>
            </div>
            <div className="space-y-2">
              {decision.scores.map((row) => (
                <div key={row.botId} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>
                      {row.botName}{" "}
                      <span className="text-muted-foreground">
                        {row.modelRoute}
                      </span>
                    </span>
                    <span>{row.score}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-foreground/80"
                      style={{ width: `${(row.score / max) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Matched rules
              </p>
              {decision.matches.length === 0 ? (
                <p className="text-xs text-muted-foreground">None.</p>
              ) : (
                <ul className="space-y-1 font-mono text-[11px]" data-testid="route-matches">
                  {decision.matches.map((match) => (
                    <li
                      key={match.ruleId}
                      className="grid grid-cols-[4.5rem_1fr_auto] gap-2"
                    >
                      <span className="text-muted-foreground">{match.kind}</span>
                      <span>{match.evidence}</span>
                      <span>+{match.weight}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Pick an issue.</p>
        )}
        <div className="space-y-2 border-t pt-3">
          <Label>Manual override</Label>
          <Select
            value={overrideBotId || "auto"}
            onValueChange={(value) =>
              onOverride(value === "auto" ? "" : value)
            }
          >
            <SelectTrigger className="w-full" data-testid="override-select">
              <SelectValue placeholder="Router decides" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Router decides</SelectItem>
              {bots.map((bot) => (
                <SelectItem key={bot.id} value={bot.id}>
                  {bot.name} · {bot.modelRoute}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            className="w-full"
            onClick={onDispatch}
            disabled={!decision || dispatching}
            data-testid="dispatch"
          >
            {dispatching ? "Dispatching…" : "Dispatch to worktree"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
