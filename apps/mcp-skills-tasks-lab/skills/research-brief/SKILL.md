---
name: research-brief
description: Run the lab's slow research tool as an MCP Task that pauses for a focus string, then completes with a fake brief.
---

# Research brief

The `research` tool does not call an LLM. It sleeps through a working phase, then moves to `input_required` and asks which focus the brief should emphasize.

1. Call `research` (optional `topic` argument).
2. Receive `resultType: "task"` plus a `taskId`.
3. Poll `tasks/get` until `input_required`.
4. Send `tasks/update` with the focus string.
5. Poll until `completed`. The `result` is a deterministic fake brief.

Cancel at any non-terminal state with `tasks/cancel`.
