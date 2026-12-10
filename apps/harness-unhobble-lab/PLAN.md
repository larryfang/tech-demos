# Harness Unhobble Lab — PLAN

## Goal
Paste or upload a system prompt, tool list, or harness config and get a deterministic anti-pattern audit (evidence spans, rationale, rewrite diffs) plus a labeled simulated before/after cost-per-ticket panel.

## Stack
- Scaffold: `bunx create-next-app` (App Router, TypeScript, Tailwind) so the optional Claude AI audit can live in a server route; Bun runtime
- UI: shadcn/ui (button, card, badge, textarea, label, tabs, chart) — default theme, components on demand
- Rules: original TypeScript engine (one rule per blog anti-pattern) + `diff` for unified patches; `recharts` via shadcn chart
- Optional live: `ANTHROPIC_API_KEY` on the server only; fixture-first offline otherwise

## Tasks
1. Pick a seeded hobbled fixture (support-desk prompt, coding harness YAML, overlapping tools, booster-heavy prompt) or paste/upload text → see it in the editor.
2. Run the local audit → highlighted evidence spans, findings list (rule id, severity, why, rewrite), and a unified diff of the suggested unhobbling.
3. See a simulated tokens/turns/cost-per-ticket chart for that fixture (before vs after fixes), labeled as simulation, not benchmark data.
4. With no `ANTHROPIC_API_KEY`, AI audit is disabled with a hint; with a key, the button calls Claude server-side for extra findings.
5. `bun test` covers the rules engine and cost model; README documents `bun install && bun run dev` and the optional env var.

## Decisions & risks
- Next.js over Vite because the optional AI audit must keep `ANTHROPIC_API_KEY` off the client.
- Inspired by Lance Martin’s “Unhobbling agent harnesses” (8 Dec 2026); original rule text and invented fixtures — no copied skill/command source.
- Cost panel is a deterministic model using the blog’s published deltas as multipliers, clearly marked simulated.
- `bunfig.toml` with `minimumReleaseAge = 259200` is created before `bun install`.
- No auth, persistence, live harness edits, or real benchmark runs.
