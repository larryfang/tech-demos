# MCP Skills + Tasks Lab

Single-user inspector for two MCP additions from the [ClaudeDevs “MCP turns two”](https://x.com/ClaudeDevs/status/2125289794871963935) announcement:

1. **Skills over MCP** — a server publishes a `skills/` folder (`SKILL.md` + files). The client lists them and verifies each file’s SHA-256 digest.
2. **Tasks** (`io.modelcontextprotocol/tasks`) — a slow `research` tool returns a task handle. You poll, provide input, complete, or cancel.

No API keys. No LLM. The research brief is a deterministic fixture.

## Run

```sh
bun install
bun run dev
```

Open http://localhost:5173. The Bun process starts the in-process MCP server/client **and** the Vite inspector (`/api` is proxied to port 8787).

```sh
bun test
bun run build
```

## What you should see

- Three skills: `digest-check`, `research-brief`, `task-lab`. Opening a file shows **verification pass**.
- **Tamper copy** appends a marker to a working copy (not the files on disk). Digest verification **fails**. **Restore** returns to pass.
- **Start research** → timeline `working` → after ~8s `input_required`. Send a focus string → `completed` with a fake brief.
- **Cancel task** from `working` or `input_required` ends in `cancelled`.

Override phase length with `RESEARCH_PHASE_MS` (milliseconds per working phase; default `8000`).

## How it works

```
Inspector (Vite) --HTTP /api--> Bun bridge --InMemoryTransport--> MCP server
                                              SkillsClient.read
                                              tools/call research
                                              tasks/get | update | cancel
```

- Skills: `@modelcontextprotocol/server@2.4.0` `loadSkills` + `attach`, client `SkillsClient`.
- Tasks: spec-faithful local store registered as `tasks/get`, `tasks/update`, `tasks/cancel`. Official `TasksExtension` shipped in SDK 2.5.0, which is newer than this app’s `minimumReleaseAge` gate — see `PLAN.md`.

## Stack

Vite (react-ts) · Bun · Tailwind v4 · shadcn/ui · MCP TypeScript SDK v2.4.0
