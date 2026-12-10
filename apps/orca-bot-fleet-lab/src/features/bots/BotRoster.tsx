import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { Bot } from "@/types"

type Props = {
  bots: Bot[]
  onChange: (bots: Bot[]) => void
  onSave: () => void
  saving: boolean
}

export function BotRoster({ bots, onChange, onSave, saving }: Props) {
  function update(id: string, patch: Partial<Bot>) {
    onChange(bots.map((bot) => (bot.id === id ? { ...bot, ...patch } : bot)))
  }

  return (
    <Card size="sm" data-testid="bot-roster">
      <CardHeader className="border-b">
        <CardTitle>Fleet</CardTitle>
        <p className="text-xs text-muted-foreground">
          Explicit model routes. Not a black box.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-3">
        {bots.map((bot) => (
          <div
            key={bot.id}
            className="space-y-2 rounded-lg border border-border/80 bg-muted/20 p-3"
            data-testid={`bot-${bot.id}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor={`name-${bot.id}`} className="text-xs uppercase tracking-wide text-muted-foreground">
                Bot
              </Label>
              <code className="font-mono text-[11px] text-muted-foreground">
                {bot.id}
              </code>
            </div>
            <Input
              id={`name-${bot.id}`}
              value={bot.name}
              onChange={(event) => update(bot.id, { name: event.target.value })}
            />
            <Label htmlFor={`route-${bot.id}`} className="text-xs">
              Model route
            </Label>
            <Input
              id={`route-${bot.id}`}
              className="font-mono"
              value={bot.modelRoute}
              onChange={(event) =>
                update(bot.id, { modelRoute: event.target.value })
              }
              data-testid={`bot-route-${bot.id}`}
            />
            <Label htmlFor={`role-${bot.id}`} className="text-xs">
              Role prompt
            </Label>
            <Textarea
              id={`role-${bot.id}`}
              rows={3}
              value={bot.rolePrompt}
              onChange={(event) =>
                update(bot.id, { rolePrompt: event.target.value })
              }
            />
            <ul className="space-y-1 font-mono text-[11px] text-muted-foreground">
              {bot.rules.map((rule) => (
                <li key={rule.id}>
                  {rule.kind}:{rule.pattern}{" "}
                  <span className="text-foreground">+{rule.weight}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <Button
          onClick={onSave}
          disabled={saving}
          data-testid="save-bots"
        >
          {saving ? "Saving…" : "Save fleet"}
        </Button>
      </CardContent>
    </Card>
  )
}
