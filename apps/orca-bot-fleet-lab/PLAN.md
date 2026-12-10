# Orca Bot Fleet Lab — PLAN

## Goal
A single-user local web console that defines bots with explicit model routes, routes a mock GitHub/Linear issue with a visible why, runs it in an isolated git worktree, and lets you review the diff.

## Stack
- Scaffold: `bunx create-vite` (react-ts) plus a Vite middleware API (same pattern as `openbot-team-room`) — git worktrees, SSE logs, and a local JSON store are filesystem/process work; a small Bun-side server in Vite is simpler than Next.js routes.
- Runtime: Bun (`bun install && bun run dev`)
- UI: Tailwind v4 + shadcn/ui (button, card, badge, input, textarea, label, select, scroll-area, tabs)
- Persistence: `.data/` JSON + a scratch git repo (gitignored)

## Tasks
1. Open the lab → see three seeded bots (Harbor / Reef / Kelp) with name, role, and model route (`claude-code:sonnet`, `codex:gpt`, `grok`); edit and persist.
2. Pick a mock issue (4+ fixtures) → a rules-based router names the bot and model, lists matched labels/keywords/paths, and allows a manual override.
3. Dispatch → server creates a scratch-repo worktree on its own branch and a stub agent applies a deterministic fixture patch, streaming timeline steps.
4. Review the unified diff, comment on a line, see the fleet board of tasks/worktrees, and remove a worktree.
5. With `ORCA_LAB_AGENT_CMD` unset the stub always runs; when set, the same worktree can spawn that CLI instead. `bun test` covers router, worktree manager, and stub agent.

## Decisions & risks
- Homage only: concepts from [Orca](https://github.com/stablyai/orca) (MIT). No vendored or copied source.
- Fixture-first: no Slack/Linear/GitHub sign-in, no real model calls by default.
- Scratch repo lives under `.data/sandbox`; worktrees under `.data/worktrees/<taskId>`.
- `bunfig.toml` with `minimumReleaseAge = 259200` is created before `bun install`.
- Out of scope: auth, multi-user, webhooks, production hardening.
