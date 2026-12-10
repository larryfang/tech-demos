export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json }

export type FormFieldType = "string" | "number" | "boolean" | "enum" | "json"

export type FormField = {
  id: string
  name: string
  label: string
  type: FormFieldType
  description?: string
  required?: boolean
  defaultValue?: unknown
  options?: string[]
  source: "arg" | "flag" | "schema"
  flag?: string
  short?: string
  takesValue?: boolean
  repeatable?: boolean
  positional?: boolean
}

export type CommandSpec = {
  path: string[]
  name: string
  help: string
  args: FormField[]
  flags: FormField[]
  hasSchema: boolean
  hasChildren: boolean
  aliases: string[]
}

export type DryRunRequest = {
  method: string
  url: string
  headers: Record<string, string[]>
  body: unknown
}

export type DryRunPreview = {
  dryRun: boolean
  local?: boolean
  command?: string
  message?: string
  request?: DryRunRequest
  raw: string
  source: "json" | "human" | "fixture"
}

export type RuntimeStatus = {
  binary: boolean
  binaryPath: string | null
  hasKey: boolean
  version: string | null
  mode: "fixture" | "dry-run" | "live-ready"
  banner: string
}

export type RunMode = "fixture" | "dry-run" | "live"

export type HistoryEntry = {
  id: string
  at: string
  path: string[]
  shell: string
  mode: RunMode
  method?: string
  url?: string
}

export type GalleryItem = {
  name: string
  url: string
  size: number
  mtime: string
}

export type RunPayload = {
  path: string[]
  values: Record<string, unknown>
  live?: boolean
}

export type RunResponse = {
  mode: RunMode
  reason: string
  argv: string[]
  shell: string
  preview?: DryRunPreview
  output?: string
  gallery?: GalleryItem[]
  error?: string
}
