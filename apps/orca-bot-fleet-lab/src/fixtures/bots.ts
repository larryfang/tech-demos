import type { Bot } from "../types.ts"

export const DEFAULT_BOTS: Bot[] = [
  {
    id: "harbor",
    name: "Harbor",
    modelRoute: "claude-code:sonnet",
    rolePrompt:
      "Backend mate. Own APIs, checkout, and persistence. Prefer small typed patches and honest status codes over thrown strings.",
    rules: [
      { id: "h-label-backend", kind: "label", pattern: "backend", weight: 5 },
      { id: "h-label-api", kind: "label", pattern: "api", weight: 4 },
      { id: "h-label-bug", kind: "label", pattern: "bug", weight: 1 },
      { id: "h-kw-checkout", kind: "keyword", pattern: "checkout", weight: 4 },
      { id: "h-kw-endpoint", kind: "keyword", pattern: "endpoint", weight: 3 },
      { id: "h-kw-500", kind: "keyword", pattern: "500", weight: 2 },
      { id: "h-path-api", kind: "path", pattern: "src/api", weight: 4 },
      { id: "h-path-server", kind: "path", pattern: "server/", weight: 3 },
    ],
  },
  {
    id: "reef",
    name: "Reef",
    modelRoute: "grok",
    rolePrompt:
      "Interface mate. Own layout, CSS, and React components. Keep copy on one line at 375px and never hide a CTA.",
    rules: [
      { id: "r-label-frontend", kind: "label", pattern: "frontend", weight: 5 },
      { id: "r-label-ui", kind: "label", pattern: "ui", weight: 4 },
      { id: "r-kw-viewport", kind: "keyword", pattern: "viewport", weight: 4 },
      { id: "r-kw-css", kind: "keyword", pattern: "css", weight: 3 },
      { id: "r-kw-wrap", kind: "keyword", pattern: "wrap", weight: 2 },
      { id: "r-path-components", kind: "path", pattern: "src/components", weight: 4 },
      { id: "r-path-tsx", kind: "path", pattern: ".tsx", weight: 1 },
    ],
  },
  {
    id: "kelp",
    name: "Kelp",
    modelRoute: "codex:gpt",
    rolePrompt:
      "Specs mate. Own README, setup steps, and unit tests. Document the worktree path and prove tax rounding in cents.",
    rules: [
      { id: "k-label-docs", kind: "label", pattern: "docs", weight: 5 },
      { id: "k-label-tests", kind: "label", pattern: "tests", weight: 5 },
      { id: "k-kw-readme", kind: "keyword", pattern: "readme", weight: 4 },
      { id: "k-kw-unit", kind: "keyword", pattern: "unit test", weight: 4 },
      { id: "k-path-readme", kind: "path", pattern: "README.md", weight: 5 },
      { id: "k-path-test", kind: "path", pattern: ".test.ts", weight: 4 },
    ],
  },
]
