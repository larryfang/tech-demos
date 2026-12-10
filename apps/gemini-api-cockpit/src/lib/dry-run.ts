import type { DryRunPreview, DryRunRequest } from "./types"

const REDACTED = "[REDACTED]"

const SENSITIVE_HEADERS = new Set([
  "authorization",
  "proxy-authorization",
  "x-api-key",
  "api-key",
  "x-session-token",
  "cookie",
  "set-cookie",
  "x-goog-api-key",
])

const SENSITIVE_JSON = new Set([
  "password",
  "secret",
  "token",
  "accesstoken",
  "refreshtoken",
  "apikey",
  "privatekey",
  "clientsecret",
])

const SENSITIVE_QUERY = new Set([
  "apikey",
  "accesstoken",
  "token",
  "key",
  "clientsecret",
  "password",
  "signature",
])

export function parseDryRun(stdout: string, stderr = ""): DryRunPreview {
  const json = extractJsonPreview(stdout) ?? extractJsonPreview(stderr)
  if (json) {
    return redactPreview({
      dryRun: json.dry_run === true || json.dryRun === true || true,
      local: json.local === true,
      command: typeof json.command === "string" ? json.command : undefined,
      message: typeof json.message === "string" ? json.message : undefined,
      request: json.request ? normalizeRequest(json.request) : undefined,
      raw: JSON.stringify(json, null, 2),
      source: "json",
    })
  }
  const human = parseHumanPreview(stderr || stdout)
  if (human) return redactPreview(human)
  return redactPreview({
    dryRun: true,
    raw: (stdout || stderr).trim(),
    source: "human",
  })
}

function extractJsonPreview(text: string): Record<string, unknown> | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  for (const line of trimmed.split(/\n+/)) {
    const candidate = line.trim()
    if (!candidate.startsWith("{")) continue
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>
      if (parsed && (parsed.dry_run === true || parsed.request || parsed.local === true)) {
        return parsed
      }
    } catch {
      // keep scanning
    }
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>
    if (parsed && typeof parsed === "object") return parsed
  } catch {
    return null
  }
  return null
}

function normalizeRequest(raw: unknown): DryRunRequest {
  const obj = (raw ?? {}) as Record<string, unknown>
  const headersIn = (obj.headers ?? {}) as Record<string, unknown>
  const headers: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(headersIn)) {
    if (Array.isArray(value)) headers[key] = value.map(String)
    else if (value === undefined || value === null) headers[key] = []
    else headers[key] = [String(value)]
  }
  return {
    method: String(obj.method ?? ""),
    url: String(obj.url ?? ""),
    headers,
    body: obj.body ?? null,
  }
}

function parseHumanPreview(text: string): DryRunPreview | null {
  if (!text.includes("[DRY-RUN]")) return null
  const methodUrl = text.match(/\[DRY-RUN\] Would send:\s+(\S+)\s+(\S+)/)
  const headers: Record<string, string[]> = {}
  const headerBlock = text.match(/\[DRY-RUN\] Headers:\n([\s\S]*?)(?:\[DRY-RUN\] Body:|\[DRY-RUN\] Network call skipped)/)
  if (headerBlock) {
    for (const line of headerBlock[1].split("\n")) {
      const m = line.match(/^\s+([^:]+):\s+(.*)$/)
      if (m) headers[m[1]] = [m[2]]
    }
  }
  let body: unknown = null
  const bodyMatch = text.match(/\[DRY-RUN\] Body:\n([\s\S]*?)(?:\[DRY-RUN\] Network call skipped|$)/)
  if (bodyMatch) {
    const raw = bodyMatch[1].trim()
    try {
      body = JSON.parse(raw)
    } catch {
      body = raw
    }
  }
  return {
    dryRun: true,
    request: methodUrl
      ? { method: methodUrl[1], url: methodUrl[2], headers, body }
      : undefined,
    raw: text.trim(),
    source: "human",
  }
}

export function redactPreview(preview: DryRunPreview): DryRunPreview {
  const request = preview.request
    ? {
        method: preview.request.method,
        url: redactUrl(preview.request.url),
        headers: redactHeaders(preview.request.headers),
        body: redactJson(preview.request.body),
      }
    : undefined
  return {
    ...preview,
    request,
    raw: redactText(preview.raw),
    message: preview.message ? redactText(preview.message) : preview.message,
  }
}

export function redactHeaders(
  headers: Record<string, string[]>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [key, values] of Object.entries(headers)) {
    out[key] = isSensitiveHeader(key) ? [REDACTED] : values.map(redactText)
  }
  return out
}

export function isSensitiveHeader(key: string): boolean {
  const lower = key.toLowerCase()
  if (SENSITIVE_HEADERS.has(lower)) return true
  if (lower.endsWith("-secret") || lower.endsWith("-token")) return true
  return isSensitiveName(key)
}

export function redactJson(value: unknown): unknown {
  return redactJsonInner(value, 0)
}

function redactJsonInner(value: unknown, depth: number): unknown {
  if (depth > 64) return "<redacted:max-depth>"
  if (Array.isArray(value)) return value.map((v) => redactJsonInner(v, depth + 1))
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveJsonKey(key)) out[key] = REDACTED
      else out[key] = redactJsonInner(child, depth + 1)
    }
    return out
  }
  if (typeof value === "string") return redactText(value)
  return value
}

export function isSensitiveJsonKey(key: string): boolean {
  const normalized = normalizeKey(key)
  if (SENSITIVE_JSON.has(normalized)) return true
  if (SENSITIVE_HEADERS.has(key.toLowerCase())) return true
  return false
}

function isSensitiveName(key: string): boolean {
  const normalized = normalizeKey(key)
  if (normalized === "sig" || SENSITIVE_QUERY.has(normalized) || SENSITIVE_JSON.has(normalized)) {
    return true
  }
  return ["key", "token", "secret", "auth", "session", "cookie", "password", "credential"].some(
    (part) => normalized.includes(part),
  )
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[_-]/g, "")
}

export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url)
    parsed.username = ""
    parsed.password = ""
    const params = parsed.searchParams
    params.forEach((_value, key) => {
      if (isSensitiveName(key)) params.set(key, REDACTED)
    })
    return parsed.toString()
  } catch {
    return redactText(url)
  }
}

export function redactText(value: string): string {
  return value
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, REDACTED)
    .replace(/ya29\.[0-9A-Za-z._-]+/g, REDACTED)
    .replace(/(api[_-]?key|access[_-]?token|authorization)\s*[:=]\s*["']?[^"'\s]+/gi, `$1=${REDACTED}`)
}

export function overlayPrompt(
  preview: DryRunPreview,
  values: Record<string, unknown>,
): DryRunPreview {
  if (!preview.request || preview.request.body === null || typeof preview.request.body !== "object") {
    return preview
  }
  const body = { ...(preview.request.body as Record<string, unknown>) }
  const prompt = firstString(values, ["arg:prompt", "arg:input"])
  const model = firstString(values, ["flag:model", "schema:model"])
  const system = firstString(values, ["flag:system", "schema:system_instruction"])
  const stream = values["flag:stream"]
  const aspect = firstString(values, ["flag:aspect-ratio"])
  if (prompt && typeof body.input === "string") body.input = prompt
  if (model) body.model = model
  if (system) body.system_instruction = system
  else delete body.system_instruction
  if (typeof stream === "boolean") body.stream = stream
  if (aspect && body.response_format && typeof body.response_format === "object") {
    body.response_format = {
      ...(body.response_format as Record<string, unknown>),
      aspect_ratio: aspect,
    }
  }
  const next = {
    ...preview,
    request: { ...preview.request, body },
  }
  next.raw = JSON.stringify(
    { dry_run: true, request: next.request },
    null,
    2,
  )
  return redactPreview(next)
}

function firstString(
  values: Record<string, unknown>,
  keys: string[],
): string | undefined {
  for (const key of keys) {
    const value = values[key]
    if (typeof value === "string" && value.trim()) return value
  }
  return undefined
}
