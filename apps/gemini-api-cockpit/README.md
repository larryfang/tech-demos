# Gemini API Cockpit

Single-user local cockpit for Google’s open-source [`gemini-api`](https://github.com/google-gemini/gemini-api-cli) CLI (Apache-2.0). Inspired by [don_tech1 on X](https://x.com/don_tech1/status/2124630542738202805). This app does **not** copy the CLI source; it shells out to the binary when present and otherwise uses committed `--usage` / `--schema` / `--dry-run` fixtures.

The default demo is fully usable with **no binary and no API key**.

## What it does

1. **Command explorer** — parses `gemini-api --usage` (KDL) into a command tree. Selecting a command builds a form from usage flags/args plus simple `--schema` fields.
2. **Dry-run inspector** — runs `gemini-api <cmd> --dry-run --output-format json` (or a fixture) and shows the redacted HTTP request: method, URL, headers, JSON body. Credentials are redacted again in the UI even if the CLI output leaked them.
3. **Live mode** (optional) — only when `GEMINI_API_KEY` is set **and** `gemini-api` is on `PATH`: `generate` streams text; `image` writes files into a small gallery. Video, music, and managed agents stay dry-run only.
4. **History** — localStorage list of past commands with copy-paste shell lines.

## Run

```sh
bun install
bun run dev
```

Open http://localhost:5173. You should see a banner (fixture or dry-run), the command list, and a generate form. Click **Dry-run** to inspect the request.

```sh
bun test
bun run build
```

`bun run dev` starts Vite on 5173 and a tiny `Bun.serve` API on 8788 (`/api/*` is proxied).

## Optional: real CLI

```sh
curl -fsSL https://raw.githubusercontent.com/google-gemini/gemini-api-cli/main/scripts/install.sh | bash
gemini-api version
```

With the binary on `PATH`, Dry-run spawns the real CLI (still no network). Live `generate` / `image` also need a key:

```sh
export GEMINI_API_KEY="your-key"
bun run dev
```

Never commit keys. The server reads `GEMINI_API_KEY` from the environment only; the form cannot pass `--api-key`.

## Fixtures

Captured from `gemini-api` 0.7.0 (no secrets) under `fixtures/`:

- `usage.kdl` — `gemini-api --usage`
- `schema/generate.json`, `schema/image.json`, `schema/agent-run.json`
- `dry-run/*.json` — `--dry-run -o json` for generate, image, analyze, models list, agent run, tts

## Out of scope

Auth, multi-user, persistence beyond localStorage, live video/music/managed-agent runs.

## Stack

Vite (react-ts) · Bun · Tailwind v4 · shadcn/ui · `Bun.serve` CLI runner

See `PLAN.md` for scope.
