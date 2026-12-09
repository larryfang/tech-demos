import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import {
  isSensitiveHeader,
  overlayPrompt,
  parseDryRun,
  redactHeaders,
  redactJson,
  redactPreview,
  redactUrl,
} from "./dry-run"

const root = join(import.meta.dir, "../..")

describe("parseDryRun", () => {
  test("overlays form values onto a fixture body", async () => {
    const raw = await Bun.file(join(root, "fixtures/dry-run/generate-hydrogen.json")).text()
    const preview = overlayPrompt(parseDryRun(raw), {
      "arg:prompt": "Hello from the cockpit",
      "flag:model": "gemini-4-hydrogen",
      "flag:stream": true,
    })
    const body = preview.request?.body as Record<string, unknown>
    expect(body.input).toBe("Hello from the cockpit")
    expect(body.model).toBe("gemini-4-hydrogen")
    expect(body.stream).toBe(true)
    expect(body.system_instruction).toBeUndefined()
  })

  test("parses captured JSON dry-run fixtures", async () => {
    const raw = await Bun.file(join(root, "fixtures/dry-run/generate.json")).text()
    const preview = parseDryRun(raw)
    expect(preview.dryRun).toBe(true)
    expect(preview.request?.method).toBe("POST")
    expect(preview.request?.url).toContain("/v1beta/interactions")
    expect(preview.request?.headers["Content-Type"]?.[0]).toContain("application/json")
    expect((preview.request?.body as { input?: string }).input).toBe("Hello from the cockpit")
  })

  test("parses human stderr preview", () => {
    const stderr = `[DRY-RUN] Would send: POST https://generativelanguage.googleapis.com/v1beta/interactions
[DRY-RUN] Headers:
    Authorization: Bearer ya29.super-secret
    Content-Type: application/json
[DRY-RUN] Body:
  {"input":"hi","api_key":"AIzaSyFakeSecretValue0123456789"}
[DRY-RUN] Network call skipped.
`
    const preview = parseDryRun("", stderr)
    expect(preview.request?.method).toBe("POST")
    expect(preview.request?.headers.Authorization?.[0]).toBe("[REDACTED]")
    expect((preview.request?.body as { api_key?: string }).api_key).toBe("[REDACTED]")
  })
})

describe("redaction", () => {
  test("redacts credential headers even when the CLI did not", () => {
    expect(isSensitiveHeader("X-Goog-Api-Key")).toBe(true)
    const headers = redactHeaders({
      "X-Goog-Api-Key": ["AIzaSyThisMustNeverShow"],
      Accept: ["application/json"],
    })
    expect(headers["X-Goog-Api-Key"]).toEqual(["[REDACTED]"])
    expect(headers.Accept).toEqual(["application/json"])
  })

  test("redacts api keys in JSON bodies and query strings", () => {
    const body = redactJson({
      input: "hi",
      apiKey: "AIzaSyLeak",
      nested: { access_token: "tok_123" },
    }) as Record<string, unknown>
    expect(body.apiKey).toBe("[REDACTED]")
    expect((body.nested as { access_token: string }).access_token).toBe("[REDACTED]")
    expect(redactUrl("https://example.com/v1?key=secret-value")).toContain("key=%5BREDACTED%5D")
  })

  test("keeps already-redacted CLI output redacted", () => {
    const preview = redactPreview({
      dryRun: true,
      raw: '{"headers":{"X-Goog-Api-Key":["[REDACTED]"]}}',
      source: "json",
      request: {
        method: "POST",
        url: "https://generativelanguage.googleapis.com/v1beta/interactions",
        headers: { "X-Goog-Api-Key": ["[REDACTED]"] },
        body: { input: "hi" },
      },
    })
    expect(preview.request?.headers["X-Goog-Api-Key"]).toEqual(["[REDACTED]"])
  })
})
