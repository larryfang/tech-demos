# Gemini API Cockpit — PLAN

## Goal
A local single-user web cockpit that makes Google’s `gemini-api` CLI explorable and safe to try, including with no API key and no binary (fixture-first dry-run).

## Stack
- Scaffold: `bunx create-vite` (react-ts), Bun runtime + tiny `Bun.serve` CLI spawn server
- UI: Tailwind v4 + shadcn/ui (button, badge, card, input, textarea, label, scroll-area, select, tabs, separator) added on demand
- Data: committed `--usage` / `--schema` / `--dry-run` fixtures; live spawn of `gemini-api` when on PATH

## Tasks
1. Open the app with no binary and no key → see a dry-run banner, browse commands from fixture `--usage`, and fill a schema/flag form.
2. Click **Dry-run** → inspect the redacted HTTP request (method, URL, headers, JSON body) and copy a paste-ready shell line.
3. History lists past commands; copy the shell line back out.
4. With `GEMINI_API_KEY` + binary: **Live** streams `generate` text and saves `image` files into a small gallery. Video/music/agents stay dry-run only.
5. `bun test` covers schema-to-form mapping, dry-run parse/redaction, and CLI runner fallback.

## Decisions & risks
- CLI text command is `generate` (not `text`); the explorer labels it as text generation.
- `--schema` for generate/image is the shared `ModelInteraction` JSON Schema (~100 KB). The form uses usage flags/args first, plus simple top-level schema fields; nested objects become a `--body` JSON textarea.
- If `gemini-api` is missing, usage/schema/dry-run load from `fixtures/`. If the binary exists but no key is set, spawn real `--dry-run` (no network) and keep live disabled.
- Always re-redact credentials in the UI even if the CLI preview leaked a header or query param.
- `bunfig.toml` `[install] minimumReleaseAge = 259200` is created before `bun install`.
- Out of scope: auth, multi-user, persistence beyond localStorage, live video/music/managed-agent runs.
