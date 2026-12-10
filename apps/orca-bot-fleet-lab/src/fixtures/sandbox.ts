export const SANDBOX_FILES: Record<string, string> = {
  "README.md": `# Northwind Harbor kiosk

Invented demo shop. Not a real store.

Run whatever you already have locally.
`,
  "src/api/cart.ts": `export type Line = { sku: string; qty: number }

export function cartTotal(lines: Line[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0)
}
`,
  "src/api/checkout.ts": `export type Line = { sku: string; qty: number }

export function checkout(cart: Line[]) {
  if (cart.length === 0) {
    throw new Error("cart exploded")
  }
  return { ok: true, total: cart.reduce((sum, line) => sum + line.qty, 0) }
}
`,
  "src/components/Hero.tsx": `export function Hero() {
  return (
    <header className="hero">
      <p>Northwind Harbor — dockside coffee and dry bags.</p>
      <button type="button">Shop now for the weekend float and the weekday commute</button>
    </header>
  )
}
`,
  "src/lib/tax.ts": `export function taxCents(amountCents: number, rate: number): number {
  return Math.round(amountCents * rate)
}
`,
  "src/lib/tax.test.ts": `import { taxCents } from "./tax.ts"

function assert(cond: boolean, message: string) {
  if (!cond) throw new Error(message)
}

assert(typeof taxCents === "function", "taxCents should exist")
console.log("placeholder — add real cases")
`,
}

export const SANDBOX_COMMIT = "seed Northwind Harbor kiosk"
