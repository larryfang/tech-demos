# Deep Research Lab — PLAN

## Goal
A local single-user web lab that visualizes lead/subagent deep research: type a question, watch 3–5 lanes run under a search budget, stall a straggler, and read a cited report with a two-sentence top-line and an Unresolved section.

## Stack
- Scaffold: `bunx create-vite` (react-ts), Bun runtime
- UI: Tailwind v4 + shadcn/ui (badge, button, card, input, textarea, scroll-area)
- Orchestration: small `Bun.serve` SSE server; fixture corpus + scripted agents by default; optional `@google/genai` when `GEMINI_API_KEY` is set

## Tasks
1. Enter a question (or the sample) → lead planner shows 3–5 sub-question lanes.
2. Each lane streams findings with a visible step/search budget (e.g. 3/10) and kept source quotes.
3. Click **Stall** on one lane → lead cancels it after a timeout and continues the rest.
4. Final report: two-sentence summary, sections, Unresolved, every claim linked to a supporting quote.
5. No `GEMINI_API_KEY` → mock banner + deterministic bundled corpus. With key → Gemini plans/synthesizes over the same corpus.

## Decisions & risks
- Inspired by google-gemini/demolab `deep-research` (Apache-2.0). Original UI, orchestrator, prompts, and fixture texts — no copied skill code.
- Search stays over the bundled corpus in both modes (no web crawl). Gemini is optional for plan/synthesis only.
- `bunfig.toml` with `minimumReleaseAge = 259200` before `bun install`.
- No auth, no persistence beyond last-question localStorage, single user.
