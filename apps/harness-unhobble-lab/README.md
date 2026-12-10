# Unhobble Lab

Single-user web lab **inspired by** [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/) (Lance Martin, 8 Dec 2026) and [this bookmark](https://x.com/ClaudeDevs/status/2130377920824877172).

Paste or upload a system prompt, tool list (JSON), or harness config (YAML/JSON). A **local TypeScript rules engine** flags harness anti-patterns (verification rituals, redundant review, reasoning scaffolds, fixed process guidance, narrow/overlapping tools, mandatory sub-agent delegation, undersized token budgets, missing clock, boosters), highlights evidence, and shows a unified diff of suggested rewrites plus a **simulated** support-desk cost-per-ticket panel.

This is an **original fixture-first demo**. It is not a fork of the `harness-audit` / `prompt-audit` commands. Fixtures are invented; no customer data.

## Run

```bash
bun install
bun run dev
```

Open http://localhost:3000. The **Support-desk agent** fixture is selected. You should see highlighted findings, a rewrite diff, and a simulated cost chart without any API key.

```bash
bun test
```

## Optional AI audit

The local engine is the default. If `ANTHROPIC_API_KEY` is set **server-side**, the **AI audit** button calls the Claude Messages API for extra findings. The key is never sent to the browser. Without a key the button is disabled and the rest of the app stays offline.

1. Copy `.env.example` to `.env.local` (gitignored):

   ```bash
   ANTHROPIC_API_KEY=your_key_here
   # optional
   # ANTHROPIC_MODEL=claude-sonnet-4-5
   ```

2. Restart `bun run dev`. The header shows **Live ready**.

## Stack

Next.js (App Router) · Bun · shadcn/ui · original rules engine · `diff` · recharts

See `PLAN.md` for scope.
