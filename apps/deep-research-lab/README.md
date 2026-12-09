# Deep Research Lab

Single-user web lab **inspired by** the [`deep-research` skill](https://github.com/google-gemini/demolab/blob/main/skills/deep-research/SKILL.md) in [google-gemini/demolab](https://github.com/google-gemini/demolab) (Apache-2.0), via [this bookmark](https://x.com/_philschmid/status/2126312946389377447).

A lead agent splits a question into 3–5 sub-questions. Parallel research lanes search a bundled corpus under a visible step budget, keep primary-source quotes, and the lead writes a cited report with a two-sentence top-line and an **Unresolved** section. Stall a lane to watch the lead cancel that worker and continue.

This is an **original fixture-first demo**. It does **not** copy demolab skill code or prompts.

## Run

```bash
bun install
bun run dev
```

Open http://localhost:5173. You should see a **Mock corpus** banner. No API key is required.

```bash
bun test
bun run build
```

## Happy path

1. Keep the sample question (*How close is commercial solid-state battery deployment for EVs?*) or type your own.
2. Press **Research**. Four lanes appear with a live `used/budget` counter (for example `3/10`), streaming searches, findings, and quotes.
3. Click **Stall** on the still-running **safety** lane. After a short timeout the lead cancels it and the other lanes finish.
4. Read the report: two-sentence top-line, sections, **Unresolved**, and citation markers. Click a `[quote-id]` to pin the supporting quote.

## Fixture vs Gemini

| Mode | When | What happens |
| --- | --- | --- |
| **Mock** | No `GEMINI_API_KEY` | Scripted planner, corpus search, and synthesizer. Banner stays visible. Default demo. |
| **Gemini** | `GEMINI_API_KEY` is set | Official `@google/genai` SDK plans and synthesizes. Search still runs over the bundled corpus. |

### Optional key

1. Copy `.env.example` to `.env.local` (gitignored):

   ```bash
   # GEMINI_API_KEY=your-key
   ```

2. Restart `bun run dev`. The header switches to **Gemini plan / synthesis**.

Never commit keys.

## This lab vs the demolab skill

| | This demo | demolab `deep-research` |
| --- | --- | --- |
| Subagents | Visual lanes over a local corpus | Live web / browser subagents |
| Budget | Visible step counter, hard stop | 8–12 search/tool steps |
| Stall | Per-lane control + timeout cancel | Lead cancels a straggler |
| Report | Two-sentence top-line, Unresolved, quote links | Cited artifact, Unresolved |
| Auth / crawl | None | Agent tooling |

## Stack

Vite (react-ts) · Bun · `Bun.serve` SSE · Tailwind v4 · shadcn/ui · bundled corpus · optional `@google/genai`

See `PLAN.md` for scope.
