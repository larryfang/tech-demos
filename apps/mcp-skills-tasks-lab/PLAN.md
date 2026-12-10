# MCP Skills + Tasks Lab — PLAN

## Goal
A local single-user inspector that lists MCP Skills from a real catalog (with SHA-256 digest verification, including a tamper-fail path) and drives a long-running `research` tool through MCP Tasks (`working` → `input_required` → `completed` / `cancelled`) — no API keys, no LLM.

## Stack
- Scaffold: `bunx create-vite` (react-ts), Bun runtime + a small Bun HTTP bridge
- UI: Tailwind v4 + shadcn/ui (badge, button, card, input, scroll-area, textarea)
- MCP: `@modelcontextprotocol/server` + `@modelcontextprotocol/client` **2.4.0** (v2 split packages; Skills `ext/skills` lives here, not on v1 `@modelcontextprotocol/sdk`)
- Tasks: spec-faithful local store + `tasks/get|update|cancel` handlers (see Decisions)

## Tasks
1. Open the inspector → see 3 published skills, open `SKILL.md` + files, digest verification **pass**.
2. Click **Tamper** on a file copy → verification **fail** (digest mismatch); **Restore** returns to pass.
3. Start **research** → timeline shows `working`; midway `input_required`; send a focus string via `tasks/update` → `completed` with a fake brief.
4. Start a second job and **Cancel** → timeline ends `cancelled`.
5. `bun test` covers digest pass/fail, task transitions (incl. input + cancel), and skills listing.

## Decisions & risks
- **v2.4.0, not 2.5.0.** Skills (`loadSkills`, `attach`, `SkillsClient`) shipped in 2.4.0 (2026-10-23). Official `TasksExtension` / `InMemoryTaskStore` (`ext/tasks`) landed in **2.5.0** (2026-12-08), which is newer than `minimumReleaseAge = 259200` (3 days). Local Tasks match SEP-2663 / `io.modelcontextprotocol/tasks` wire: `resultType: "task"` on `tools/call`; `tasks/get`, `tasks/update`, `tasks/cancel`; states `working | input_required | completed | cancelled`.
- **`@modelcontextprotocol/ext-tasks` 0.2.3** is a client requester (needs 2.5-era `rawDispatch` / `v2RequestFraming` for 2026-07-28). Not used; the Bun bridge polls the local handlers through the same MCP client.
- SDK 2.4.0’s 2026-era lift treats `params.inputResponses` as multi-round-trip retry fields and removes them before custom handlers. The lab still sends the spec shape and also reads the lifted map / a `focus` field.
- In-process `InMemoryTransport` (both halves from `@modelcontextprotocol/server`). HTTP JSON is inspector glue only.
- Tamper mutates an in-memory **copy**, not `skills/` on disk (git stays clean). Pass path uses real `SkillsClient.read`.
- Research job: default **8s + 8s** phases (~16s machine time plus input ≈ a ~30s sitting). Tests inject 10ms. Override with `RESEARCH_PHASE_MS`.
- `bunfig.toml` `[install] minimumReleaseAge = 259200` before any install. No auth, no persistence, no real LLM.
