---
name: task-lab
description: MCP Tasks extension (io.modelcontextprotocol/tasks) states and methods used by this lab.
---

# Task lab

The Tasks extension (`io.modelcontextprotocol/tasks`, SEP-2663) lets a server return a durable handle instead of blocking on `tools/call`.

| Status | Meaning |
| --- | --- |
| `working` | Job is running. |
| `input_required` | Client must answer `inputRequests` via `tasks/update`. |
| `completed` | Terminal. `result` holds the original method’s result. |
| `cancelled` | Terminal. Cooperative; this lab honors cancel. |
| `failed` | Terminal JSON-RPC failure (not used on the happy path). |

Methods: `tasks/get`, `tasks/update`, `tasks/cancel`. Poll using `pollIntervalMs`.

See [references/STATES.md](references/STATES.md).
