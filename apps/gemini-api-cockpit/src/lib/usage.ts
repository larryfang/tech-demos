import type { CommandSpec, FormField } from "./types"

export type KdlNode = {
  name: string
  args: string[]
  props: Record<string, string | boolean | number>
  children: KdlNode[]
}

const SKIP_FLAGS = new Set(["help", "schema", "stdin"])

export function parseKdlDocument(source: string): KdlNode[] {
  const lines = expandMultiline(source)
  const { nodes, next } = parseNodes(lines, 0, 0)
  if (next < lines.length) {
    const leftover = lines.slice(next).join("\n").trim()
    if (leftover && leftover !== "}") {
      // ignore trailing whitespace
    }
  }
  return nodes
}

function expandMultiline(source: string): string[] {
  const out: string[] = []
  let i = 0
  const raw = source.split(/\r?\n/)
  while (i < raw.length) {
    const line = raw[i]
    const count = (line.match(/"""/g) ?? []).length
    if (count % 2 === 1) {
      const parts = [line]
      i += 1
      while (i < raw.length && !raw[i].includes('"""')) {
        parts.push(raw[i])
        i += 1
      }
      if (i < raw.length) {
        parts.push(raw[i])
        i += 1
      }
      const joined = parts.join("\n")
      out.push(joined.replace(/"""[\s\S]*?"""/g, (block) => {
        const inner = block.slice(3, -3).replace(/\s+/g, " ").trim()
        return JSON.stringify(inner)
      }))
      continue
    }
    out.push(line)
    i += 1
  }
  return out
}

function parseNodes(
  lines: string[],
  start: number,
  minIndent: number,
): { nodes: KdlNode[]; next: number } {
  const nodes: KdlNode[] = []
  let i = start
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim() || line.trim().startsWith("//")) {
      i += 1
      continue
    }
    const indent = line.length - line.trimStart().length
    const trimmed = line.trim()
    if (trimmed === "}") {
      return { nodes, next: i + 1 }
    }
    if (indent < minIndent) {
      return { nodes, next: i }
    }
    const parsed = parseNodeLine(trimmed)
    i += 1
    if (parsed.opens) {
      const child = parseNodes(lines, i, indent + 1)
      parsed.node.children = child.nodes
      i = child.next
    }
    nodes.push(parsed.node)
  }
  return { nodes, next: i }
}

function parseNodeLine(line: string): { node: KdlNode; opens: boolean } {
  let rest = line
  let opens = false
  if (rest.endsWith("{")) {
    opens = true
    rest = rest.slice(0, -1).trimEnd()
  }
  const nameMatch = rest.match(/^([A-Za-z_][\w-]*)\s*/)
  if (!nameMatch) {
    return {
      node: { name: "unknown", args: [rest], props: {}, children: [] },
      opens,
    }
  }
  const name = nameMatch[1]
  rest = rest.slice(nameMatch[0].length)
  const args: string[] = []
  const props: Record<string, string | boolean | number> = {}
  while (rest.trim()) {
    rest = rest.trim()
    const prop = rest.match(/^([A-Za-z_][\w-]*)=/)
    if (prop) {
      rest = rest.slice(prop[0].length)
      const { value, rest: next } = readValue(rest)
      props[prop[1]] = value
      rest = next
      continue
    }
    const { value, rest: next } = readValue(rest)
    args.push(String(value))
    rest = next
  }
  return { node: { name, args, props, children: [] }, opens }
}

function readValue(input: string): {
  value: string | boolean | number
  rest: string
} {
  const s = input.trimStart()
  if (s.startsWith("#true")) return { value: true, rest: s.slice(5) }
  if (s.startsWith("#false")) return { value: false, rest: s.slice(6) }
  if (s.startsWith('"')) {
    let i = 1
    let out = ""
    while (i < s.length) {
      const ch = s[i]
      if (ch === "\\") {
        out += s[i + 1] ?? ""
        i += 2
        continue
      }
      if (ch === '"') {
        return { value: out, rest: s.slice(i + 1) }
      }
      out += ch
      i += 1
    }
    return { value: out, rest: "" }
  }
  const token = s.match(/^[^\s]+/)
  if (!token) return { value: "", rest: "" }
  const raw = token[0]
  if (/^-?\d+(\.\d+)?$/.test(raw)) return { value: Number(raw), rest: s.slice(raw.length) }
  return { value: raw, rest: s.slice(raw.length) }
}

export function commandsFromUsage(source: string): CommandSpec[] {
  const roots = parseKdlDocument(source)
  const out: CommandSpec[] = []
  for (const node of roots) {
    if (node.name === "cmd") walkCmd(node, [], out)
  }
  return out
}

function walkCmd(node: KdlNode, parent: string[], out: CommandSpec[]) {
  const name = String(node.args[0] ?? "")
  if (!name) return
  const path = [...parent, name]
  const childCmds = node.children.filter((c) => c.name === "cmd")
  const aliases = node.children
    .filter((c) => c.name === "alias")
    .map((c) => String(c.args[0] ?? ""))
    .filter(Boolean)
  const args = node.children
    .filter((c) => c.name === "arg")
    .map((c) => argToField(c))
  const flags = node.children
    .filter((c) => c.name === "flag")
    .map((c) => flagToField(c))
    .filter((f): f is FormField => f !== null)
  out.push({
    path,
    name,
    help: String(node.props.help ?? ""),
    args,
    flags,
    hasSchema: flags.some((f) => f.name === "schema") || node.children.some((c) => {
      if (c.name !== "flag") return false
      return String(c.args[0] ?? "").includes("--schema")
    }),
    hasChildren: childCmds.length > 0,
    aliases,
  })
  for (const child of childCmds) walkCmd(child, path, out)
}

function argToField(node: KdlNode): FormField {
  const name = String(node.args[0] ?? "arg")
  return {
    id: `arg:${name}`,
    name,
    label: name,
    type: "string",
    description: String(node.props.help ?? ""),
    source: "arg",
    positional: true,
    repeatable: node.props.var === true,
  }
}

function flagToField(node: KdlNode): FormField | null {
  const signature = String(node.args[0] ?? "")
  const parsed = parseFlagSignature(signature)
  if (!parsed || SKIP_FLAGS.has(parsed.long)) return null
  if (node.props.hide === true) return null
  const suggestions = node.children.find((c) => c.name === "suggestions")
  const options = suggestions?.args.map(String) ?? []
  const defaultValue = node.props.default
  const type: FormField["type"] = options.length
    ? "enum"
    : parsed.takesValue
      ? "string"
      : "boolean"
  return {
    id: `flag:${parsed.long}`,
    name: parsed.long,
    label: parsed.long,
    type,
    description: String(node.props.help ?? ""),
    defaultValue,
    options: options.length ? options : undefined,
    source: "flag",
    flag: `--${parsed.long}`,
    short: parsed.short,
    takesValue: parsed.takesValue,
    repeatable: parsed.repeatable || node.props.var === true,
  }
}

export function parseFlagSignature(signature: string): {
  long: string
  short?: string
  takesValue: boolean
  repeatable: boolean
} | null {
  const long = signature.match(/--([a-z0-9-]+)/i)
  if (!long) return null
  const short = signature.match(/(?:^|\s)-([A-Za-z])(?:\s|$)/)
  const value = signature.match(/<([^>]+)>/)
  return {
    long: long[1],
    short: short?.[1],
    takesValue: Boolean(value),
    repeatable: Boolean(value?.[1].endsWith("...")),
  }
}

export function findCommand(
  commands: CommandSpec[],
  path: string[],
): CommandSpec | undefined {
  const key = path.join(" ")
  return commands.find((c) => c.path.join(" ") === key)
}
