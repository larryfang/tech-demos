export type FilePatch = { path: string; contents: string }

export const ISSUE_PATCHES: Record<string, FilePatch[]> = {
  "gh-412": [
    {
      path: "src/api/checkout.ts",
      contents: `export type Line = { sku: string; qty: number }

export class EmptyCartError extends Error {
  status = 400
  constructor() {
    super("EmptyCart")
    this.name = "EmptyCartError"
  }
}

export function checkout(cart: Line[]) {
  if (cart.length === 0) {
    throw new EmptyCartError()
  }
  return { ok: true, total: cart.reduce((sum, line) => sum + line.qty, 0) }
}
`,
    },
  ],
  "lin-207": [
    {
      path: "src/components/Hero.tsx",
      contents: `export function Hero() {
  return (
    <header className="hero">
      <p>Northwind Harbor — dockside coffee and dry bags.</p>
      <button type="button" className="cta whitespace-nowrap">
        Shop now
      </button>
    </header>
  )
}
`,
    },
  ],
  "gh-418": [
    {
      path: "README.md",
      contents: `# Northwind Harbor kiosk

Invented demo shop. Not a real store.

## Setup

\`\`\`sh
bun install
bun test
\`\`\`

## Isolated worktree

From the sandbox checkout:

\`\`\`sh
git worktree add -b lab/example ../worktrees/example
\`\`\`

Each task gets its own branch and on-disk copy so agents never share a dirty tree.
`,
    },
  ],
  "lin-221": [
    {
      path: "src/lib/tax.test.ts",
      contents: `import { taxCents } from "./tax.ts"

function assertEqual(actual: number, expected: number, label: string) {
  if (actual !== expected) {
    throw new Error(\`\${label}: expected \${expected}, got \${actual}\`)
  }
}

assertEqual(taxCents(1000, 0), 0, "0%")
assertEqual(taxCents(1000, 0.08875), 89, "8.875% NYC rounds to cents")
assertEqual(taxCents(1, 0.08875), 0, "sub-cent rounds down")
console.log("tax cases passed")
`,
    },
  ],
  "gh-430": [
    {
      path: "src/components/Hero.tsx",
      contents: `export function Hero() {
  return (
    <header className="hero relative z-0">
      <p>Northwind Harbor — dockside coffee and dry bags.</p>
      <button type="button" className="cta">
        Shop now
      </button>
    </header>
  )
}
`,
    },
  ],
}

export function patchForIssue(issueId: string): FilePatch[] {
  const patch = ISSUE_PATCHES[issueId]
  if (!patch) {
    throw new Error(`No fixture patch for issue ${issueId}`)
  }
  return patch
}
