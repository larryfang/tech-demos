import type { FormField } from "./types"

export type ArgvOptions = {
  dryRun?: boolean
  json?: boolean
}

const BLOCKED_FLAGS = new Set([
  "api-key",
  "access-token",
  "header",
  "jq",
])

export function buildArgv(
  path: string[],
  fields: FormField[],
  values: Record<string, unknown>,
  options: ArgvOptions = {},
): string[] {
  const argv = [...path]
  const byId = new Map(fields.map((f) => [f.id, f]))

  for (const field of fields.filter((f) => f.positional)) {
    const value = values[field.id]
    if (typeof value === "string" && value.trim()) argv.push(value.trim())
  }

  for (const field of fields.filter((f) => !f.positional)) {
    if (field.source === "schema") continue
    if (BLOCKED_FLAGS.has(field.name)) continue
    const value = values[field.id]
    argv.push(...flagTokens(field, value))
  }

  const bodyField = byId.get("flag:body")
  if (bodyField) {
    // already handled in flagTokens
  }

  if (options.dryRun) argv.push("--dry-run")
  if (options.json ?? options.dryRun) argv.push("--output-format", "json")
  argv.push("--no-interactive", "--color", "never")
  return argv
}

function flagTokens(field: FormField, value: unknown): string[] {
  const flag = field.flag ?? `--${field.name}`
  if (field.type === "boolean") {
    if (value === true) return [flag]
    if (value === false && field.defaultValue === true) return [`${flag}=false`]
    return []
  }
  if (value === undefined || value === null) return []
  if (typeof value === "string" && value.trim() === "") return []
  if (field.type === "json") {
    const text = typeof value === "string" ? value.trim() : JSON.stringify(value)
    if (!text) return []
    return [flag, text]
  }
  return [flag, String(value)]
}

export function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_./:=+,@-]+$/.test(value)) return value
  return `'${value.replace(/'/g, `'\\''`)}'`
}

export function toShellLine(argv: string[]): string {
  return ["gemini-api", ...argv.map(shellQuote)].join(" ")
}
