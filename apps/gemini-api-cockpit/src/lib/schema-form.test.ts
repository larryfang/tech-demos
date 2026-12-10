import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import {
  commandFormFields,
  jsonSchemaToFields,
  resolveSchema,
} from "./schema-form"
import { commandsFromUsage, findCommand } from "./usage"
import type { JsonSchema } from "./schema-form"

const root = join(import.meta.dir, "../..")

describe("jsonSchemaToFields", () => {
  test("maps primitives, enums, and nested objects", () => {
    const schema: JsonSchema = {
      type: "object",
      required: ["model"],
      properties: {
        model: { type: "string", enum: ["gemini-4-hydrogen", "gemini-4-neon"] },
        stream: { type: "boolean", default: true },
        temperature: { type: "number" },
        tools: { type: "array", items: { type: "object" } },
        nested: { $ref: "#/$defs/Blob" },
      },
      $defs: {
        Blob: { type: "object", properties: { n: { type: "string" } } },
      },
    }
    const fields = jsonSchemaToFields(schema)
    expect(fields.find((f) => f.name === "model")?.type).toBe("enum")
    expect(fields.find((f) => f.name === "model")?.options).toContain("gemini-4-neon")
    expect(fields.find((f) => f.name === "model")?.required).toBe(true)
    expect(fields.find((f) => f.name === "stream")?.type).toBe("boolean")
    expect(fields.find((f) => f.name === "temperature")?.type).toBe("number")
    expect(fields.find((f) => f.name === "tools")?.type).toBe("json")
    expect(fields.find((f) => f.name === "nested")?.type).toBe("json")
  })

  test("resolves the captured generate schema $ref to ModelInteraction", async () => {
    const schema = (await Bun.file(join(root, "fixtures/schema/generate.json")).json()) as JsonSchema
    const resolved = resolveSchema(schema, schema)
    expect(resolved.properties?.model).toBeTruthy()
    const fields = jsonSchemaToFields(schema)
    expect(fields.find((f) => f.name === "model")?.type).toBe("enum")
    expect(fields.find((f) => f.name === "stream")?.type).toBe("boolean")
    expect(fields.find((f) => f.name === "system_instruction")?.type).toBe("string")
    expect(fields.find((f) => f.name === "generation_config")?.type).toBe("json")
  })
})

describe("commandFormFields", () => {
  test("usage flags win; schema adds leftover body fields", async () => {
    const usage = await Bun.file(join(root, "fixtures/usage.kdl")).text()
    const schema = (await Bun.file(join(root, "fixtures/schema/generate.json")).json()) as JsonSchema
    const generate = findCommand(commandsFromUsage(usage), ["generate"])
    expect(generate).toBeTruthy()
    const fields = commandFormFields(generate!, schema)
    expect(fields.some((f) => f.id === "arg:prompt")).toBe(true)
    expect(fields.some((f) => f.id === "flag:model")).toBe(true)
    expect(fields.filter((f) => f.name === "model")).toHaveLength(1)
    expect(fields.some((f) => f.id === "schema:generation_config")).toBe(true)
    expect(fields.some((f) => f.id === "flag:schema")).toBe(false)
  })
})
