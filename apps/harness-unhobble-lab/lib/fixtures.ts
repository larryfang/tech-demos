export type FixtureKind = "prompt" | "yaml" | "json";

export type Fixture = {
  id: string;
  title: string;
  blurb: string;
  filename: string;
  kind: FixtureKind;
  source: string;
};

export const FIXTURES: Fixture[] = [
  {
    id: "support-desk",
    title: "Support-desk agent",
    blurb: "Hobbled ticket prompt: ritual, boosters, required specialist, scripted reasoning, fixed steps.",
    filename: "support-desk-agent.prompt.txt",
    kind: "prompt",
    source: `You are a support-desk agent for a fictional shop called Northwind Toys.
Handle refunds, order status, and shipping questions. Use invented order ids only.

IMPORTANT: You MUST be extra careful on every ticket.

After any refund or escalation, look the order up again to double-check your work.

You MUST always delegate fact-finding to the order-specialist sub-agent. Do not look up orders yourself.

Think out loud in <thinking> tags before every tool call. Write out your reasoning.

Follow these exact 5 steps for every ticket. Do not skip steps or change the order:
1. Greet the customer
2. Delegate lookup
3. Decide the policy
4. Take the action
5. Confirm twice
`,
  },
  {
    id: "coding-harness",
    title: "Coding agent harness",
    blurb: "YAML harness: tiny token budget, timeout with no clock, reviewer on every tool, fixed sprints.",
    filename: "coding-agent.harness.yaml",
    kind: "yaml",
    source: `name: coding-agent
model: opus
max_tokens: 4000
timeout_seconds: 90
# The agent is not given elapsed seconds or a wall-clock reading.
workflow:
  fixed_sprints: 8
  require_order: true
  instruction: "Complete all 8 sprints in this exact order. Do not skip a sprint."
review:
  after_every_tool_call: true
  reviewer_model: reviewer-agent
  instruction: "After each tool call, send the transcript to the reviewer agent before continuing."
tools:
  - name: think
    description: Dedicated think tool. Brainstorm in <thinking> tags between calls.
  - name: shell
    description: Run a shell command.
`,
  },
  {
    id: "overlapping-tools",
    title: "Overlapping tool list",
    blurb: "JSON tools: three order lookups and two messaging tools that cover the same actions.",
    filename: "support-tools.json",
    kind: "json",
    source: `{
  "name": "support-tools",
  "tools": [
    {
      "name": "lookup_order",
      "description": "Look up an order by id in the shop database"
    },
    {
      "name": "get_order_details",
      "description": "Get details for an order by id"
    },
    {
      "name": "fetch_order",
      "description": "Fetch an order record from the shop database"
    },
    {
      "name": "send_agent_message",
      "description": "Send a message to another agent"
    },
    {
      "name": "post_chat_message",
      "description": "Post a chat message to another agent"
    },
    {
      "name": "shell",
      "description": "Run a shell command"
    }
  ]
}
`,
  },
  {
    id: "booster-heavy",
    title: "Booster-heavy prompt",
    blurb: "System prompt stuffed with IMPORTANT / MUST / CRITICAL effort boosters.",
    filename: "booster-heavy.prompt.txt",
    kind: "prompt",
    source: `You are a coding agent working in a local demo repo.

IMPORTANT: You MUST NEVER skip tests.
CRITICAL: You MUST ALWAYS double-check the diff before you stop.
IMPORTANT: You MUST follow the playbook on every turn.
CRITICAL: ALWAYS wait for approval before editing files.
`,
  },
];

export function getFixture(id: string | undefined): Fixture | undefined {
  return FIXTURES.find((fixture) => fixture.id === id);
}
