"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { CostSimulation } from "@/lib/types";

const chartConfig = {
  before: { label: "Before (hobbled)", color: "var(--chart-2)" },
  after: { label: "After (unhobbled)", color: "var(--chart-4)" },
} satisfies ChartConfig;

function indexRows(cost: CostSimulation) {
  const tokenBase = Math.max(cost.after.tokens, 1);
  const turnBase = Math.max(cost.after.turns, 1);
  return [
    {
      metric: "Tokens",
      before: Number(((cost.before.tokens / tokenBase) * 100).toFixed(1)),
      after: 100,
    },
    {
      metric: "Turns",
      before: Number(((cost.before.turns / turnBase) * 100).toFixed(1)),
      after: 100,
    },
  ];
}

export function CostPanel({ cost }: { cost: CostSimulation }) {
  const data = indexRows(cost);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Simulated support-desk cost</CardTitle>
        <CardDescription>{cost.disclaimer}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Tokens / ticket" before={String(cost.before.tokens)} after={String(cost.after.tokens)} />
          <Stat label="Turns / ticket" before={String(cost.before.turns)} after={String(cost.after.turns)} />
          <Stat
            label="Simulated USD / ticket"
            before={`$${cost.before.usd.toFixed(4)}`}
            after={`$${cost.after.usd.toFixed(4)}`}
          />
        </div>
        <p className="text-sm">
          Modeled savings if every listed hobble is removed:{" "}
          <span className="font-medium">{cost.savingsPct}%</span>
          {cost.ruleIds.length === 0 ? " (no findings)." : "."}
        </p>
        <ChartContainer config={chartConfig} className="h-56 w-full aspect-auto">
          <BarChart data={data} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="metric" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} width={36} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="before" fill="var(--color-before)" radius={4} />
            <Bar dataKey="after" fill="var(--color-after)" radius={4} />
          </BarChart>
        </ChartContainer>
        <p className="text-xs text-muted-foreground">
          Chart is an index vs the unhobbled baseline (after = 100). Multipliers come from the
          published support-desk deltas (verification +23%, reviewer +89%, mandatory specialist +55%,
          boosters +11%).
        </p>
      </CardContent>
    </Card>
  );
}

function Stat({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-sm">
        <span className="text-muted-foreground">{before}</span>
        <span className="mx-1 text-muted-foreground">→</span>
        <span className="font-medium">{after}</span>
      </p>
    </div>
  );
}
