import type { CommandSpec, FormField, FormFieldType, Json } from "./types"

export type JsonSchema = {
  $schema?: string
  $ref?: string
  $defs?: Record<string, JsonSchema>
  definitions?: Record<string, JsonSchema>
  type?: string | string[]
  title?: string
  description?: string
  default?: unknown
  enum?: unknown[]
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  oneOf?: JsonSchema[]
  anyOf?: JsonSchema[]
  allOf?: JsonSchema[]
}

export function jsonSchemaToFields(
  schema: JsonSchema,
  options: { prefix?: string; source?: FormField["source"] } = {},
): FormField[] {
  const resolved = resolveSchema(schema, schema)
  const properties = resolved.properties ?? {}
  const required = new Set(resolved.required ?? [])
  const prefix = options.prefix ?? "schema"
  const source = options.source ?? "schema"
  const fields: FormField[] = []
  for (const [name, raw] of Object.entries(properties)) {
    const node = resolveSchema(raw, schema)
    fields.push(fieldFromSchema(name, node, schema, required.has(name), prefix, source))
  }
  return fields
}

export function resolveSchema(node: JsonSchema, root: JsonSchema): JsonSchema {
  let current = node
  const seen = new Set<string>()
  while (current.$ref) {
    if (seen.has(current.$ref)) break
    seen.add(current.$ref)
    const next = lookupRef(current.$ref, root)
    if (!next) break
    current = { ...next, description: current.description ?? next.description }
  }
  return current
}

function lookupRef(ref: string, root: JsonSchema): JsonSchema | undefined {
  if (!ref.startsWith("#/")) return undefined
  const parts = ref.slice(2).split("/")
  let cur: unknown = root
  for (const part of parts) {
    if (typeof cur !== "object" || cur === null) return undefined
    cur = (cur as Record<string, unknown>)[part]
  }
  return cur as JsonSchema
}

function fieldFromSchema(
  name: string,
  node: JsonSchema,
  root: JsonSchema,
  required: boolean,
  prefix: string,
  source: FormField["source"],
): FormField {
  const type = schemaFieldType(node, root)
  const options = enumValues(node)
  return {
    id: `${prefix}:${name}`,
    name,
    label: name.replaceAll("_", " "),
    type,
    description: node.description,
    required,
    defaultValue: node.default,
    options: type === "enum" ? options : undefined,
    source,
    takesValue: type !== "boolean",
  }
}

function enumValues(node: JsonSchema): string[] | undefined {
  if (Array.isArray(node.enum) && node.enum.every((v) => typeof v === "string")) {
    return node.enum as string[]
  }
  return undefined
}

function schemaFieldType(node: JsonSchema, root: JsonSchema): FormFieldType {
  if (Array.isArray(node.enum) && node.enum.length > 0) return "enum"
  const types = Array.isArray(node.type) ? node.type : node.type ? [node.type] : []
  if (types.includes("boolean") && types.length === 1) return "boolean"
  if (types.includes("integer") || types.includes("number")) {
    if (types.every((t) => t === "integer" || t === "number")) return "number"
  }
  if (types.includes("string") && types.length === 1) return "string"
  if (node.oneOf || node.anyOf) {
    const variants = [...(node.oneOf ?? []), ...(node.anyOf ?? [])].map((v) =>
      resolveSchema(v, root),
    )
    if (variants.every((v) => v.type === "string" || Array.isArray(v.enum))) {
      const enums = variants.flatMap((v) => enumValues(v) ?? [])
      if (enums.length) return "enum"
      return "string"
    }
    return "json"
  }
  return "json"
}

export function commandFormFields(
  command: CommandSpec,
  schema?: JsonSchema | null,
): FormField[] {
  const fromUsage = [...command.args, ...command.flags]
  const seen = new Set(fromUsage.map((f) => normalizeName(f.name)))
  const extras: FormField[] = []
  if (schema) {
    for (const field of jsonSchemaToFields(schema)) {
      if (seen.has(normalizeName(field.name))) continue
      extras.push(field)
    }
  }
  return [...fromUsage, ...extras]
}

function normalizeName(name: string): string {
  return name.toLowerCase().replaceAll("-", "_")
}

export function defaultValues(fields: FormField[]): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const field of fields) {
    if (field.defaultValue !== undefined) {
      values[field.id] = field.defaultValue
      continue
    }
    if (field.type === "boolean") values[field.id] = false
    else if (field.type === "json") values[field.id] = ""
    else values[field.id] = ""
  }
  return values
}

export function isEmptyJson(value: unknown): boolean {
  if (value === "" || value === undefined || value === null) return true
  if (typeof value === "string" && value.trim() === "") return true
  return false
}

export function parseJsonField(value: unknown): Json | undefined {
  if (isEmptyJson(value)) return undefined
  if (typeof value !== "string") return value as Json
  return JSON.parse(value) as Json
}
