import type { MockIssue } from "../types.ts"

export const MOCK_ISSUES: MockIssue[] = [
  {
    id: "gh-412",
    source: "github",
    key: "GH-412",
    title: "POST /checkout returns 500 when the cart is empty",
    body: "Northwind Harbor kiosk: an empty cart should 400 with EmptyCart instead of throwing. The /checkout endpoint currently 500s.",
    labels: ["backend", "bug", "api"],
    paths: ["src/api/checkout.ts"],
  },
  {
    id: "lin-207",
    source: "linear",
    key: "LIN-207",
    title: "Hero CTA wraps on a 375px viewport",
    body: "The Shop now button wraps under the subhead on a 375px viewport. CSS on src/components/Hero.tsx needs a nowrap.",
    labels: ["frontend", "ui"],
    paths: ["src/components/Hero.tsx"],
  },
  {
    id: "gh-418",
    source: "github",
    key: "GH-418",
    title: "README is missing worktree setup steps",
    body: "Document bun install, bun test, and git worktree add so a new mate can clone the kiosk scratch repo.",
    labels: ["docs"],
    paths: ["README.md"],
  },
  {
    id: "lin-221",
    source: "linear",
    key: "LIN-221",
    title: "Add unit tests for the harbor tax calculator",
    body: "Cover 0%, 8.875% NYC, and rounding to cents in src/lib/tax.test.ts. The calculator lives in src/lib/tax.ts.",
    labels: ["tests"],
    paths: ["src/lib/tax.ts", "src/lib/tax.test.ts"],
  },
  {
    id: "gh-430",
    source: "github",
    key: "GH-430",
    title: "Empty-cart toast copies onto the hero on mobile",
    body: "When checkout fails, the toast paints over the hero CTA. Frontend layout on src/components/Hero.tsx; checkout still mentioned only as the trigger.",
    labels: ["frontend", "bug"],
    paths: ["src/components/Hero.tsx", "src/api/checkout.ts"],
  },
]
