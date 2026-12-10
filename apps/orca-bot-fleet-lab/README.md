# Bot Fleet Lab

A single-user local console **inspired by** [Orca](https://github.com/stablyai/orca) ([bookmark](https://x.com/Pluvio9yte/status/2130877894243364959)): define bots with explicit model routes, route a mock GitHub/Linear issue with a visible why, run it in an isolated git worktree, and review the diff.

This is an **original fixture-first demo**. It is **not** a fork, vendor, or redistribution of Orca. All fixtures are invented.

## Run

```bash
bun install
bun run dev
```

Open http://localhost:5173. No network and no credentials are required.

```bash
bun test
```

## Happy path

1. Confirm three bots: Harbor (`claude-code:sonnet`), Reef (`grok`), Kelp (`codex:gpt`).
2. Select **GH-412** (empty-cart 500). The router should pick Harbor and list matched labels, keywords, and paths.
3. Press **Dispatch to worktree**. Watch queued → routed → worktree created → stub agent steps → done.
4. Read the diff (`EmptyCartError`), click a green line, add a note.
5. Optionally override to Kelp and dispatch again. Remove a worktree from the board.

## Optional real CLI agent

By default the lab applies a deterministic fixture patch (stub agent). To spawn a real CLI in the task worktree instead, set:

```bash
ORCA_LAB_AGENT_CMD='claude -p'
```

Copy `.env.example` to `.env` if you prefer a file. Restart `bun run dev`.

The command runs with `sh -c` in the worktree. Issue text is written to stdin. These env vars are also set: `ORCA_LAB_ISSUE_ID`, `ORCA_LAB_ISSUE_KEY`, `ORCA_LAB_ISSUE_TITLE`, `ORCA_LAB_BOT_NAME`, `ORCA_LAB_MODEL_ROUTE`.

If the command is unset or empty, the stub always runs. The stub is the screenshot/video path.

Scratch git data lives in `.data/` (gitignored). **Reset lab** restores seed bots and drops worktrees.

## Stack

Vite (react-ts) · Bun · Tailwind v4 · shadcn/ui · Vite middleware API · real `git worktree`

See `PLAN.md` for scope.
