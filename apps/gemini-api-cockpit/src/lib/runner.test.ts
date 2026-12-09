import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildArgv, toShellLine } from "./argv"
import { decideRun, fixtureNameFor, isLiveCommand, statusMode } from "./runner"
import { commandFormFields } from "./schema-form"
import { commandsFromUsage, findCommand } from "./usage"

const root = join(import.meta.dir, "../..")

describe("decideRun fallback", () => {
  test("no binary → fixtures even if live is requested", () => {
    const decided = decideRun({ binaryPath: null, hasKey: false }, ["generate"], true)
    expect(decided.mode).toBe("fixture")
    expect(decided.reason).toContain("not on PATH")
  })

  test("binary without key refuses live generate and dry-runs instead", () => {
    const decided = decideRun(
      { binaryPath: "/usr/bin/gemini-api", hasKey: false },
      ["generate"],
      true,
    )
    expect(decided.mode).toBe("dry-run")
    expect(decided.reason).toContain("GEMINI_API_KEY")
  })

  test("binary + key unlocks live only for generate/image", () => {
    const runtime = { binaryPath: "/usr/bin/gemini-api", hasKey: true }
    expect(decideRun(runtime, ["generate"], true).mode).toBe("live")
    expect(decideRun(runtime, ["image"], true).mode).toBe("live")
    expect(decideRun(runtime, ["video"], true).mode).toBe("dry-run")
    expect(decideRun(runtime, ["agent", "run"], true).mode).toBe("dry-run")
    expect(isLiveCommand(["analyze"])).toBe(false)
  })

  test("status banner follows binary/key matrix", () => {
    expect(statusMode({ binaryPath: null, hasKey: false }).mode).toBe("fixture")
    expect(statusMode({ binaryPath: "/bin/gemini-api", hasKey: false }).mode).toBe("dry-run")
    expect(statusMode({ binaryPath: "/bin/gemini-api", hasKey: true }).mode).toBe("live-ready")
  })

  test("fixture names prefer hydrogen generate capture", () => {
    expect(fixtureNameFor(["generate"], {})).toBe("generate")
    expect(fixtureNameFor(["generate"], { "flag:model": "gemini-4-hydrogen" })).toBe(
      "generate-hydrogen",
    )
    expect(fixtureNameFor(["models", "list"], {})).toBe("models-list")
    expect(fixtureNameFor(["music"], {})).toBe("generate")
  })
})

describe("argv builder", () => {
  test("builds a copy-paste generate dry-run line", async () => {
    const usage = await Bun.file(join(root, "fixtures/usage.kdl")).text()
    const generate = findCommand(commandsFromUsage(usage), ["generate"])
    expect(generate).toBeTruthy()
    const fields = commandFormFields(generate!)
    const argv = buildArgv(
      ["generate"],
      fields,
      {
        "arg:prompt": "Hello from the cockpit",
        "flag:model": "gemini-4-hydrogen",
        "flag:system": "Be concise",
        "flag:stream": false,
      },
      { dryRun: true },
    )
    expect(argv[0]).toBe("generate")
    expect(argv).toContain("Hello from the cockpit")
    expect(argv).toContain("--model")
    expect(argv).toContain("gemini-4-hydrogen")
    expect(argv).toContain("--stream=false")
    expect(argv).toContain("--dry-run")
    expect(argv).toContain("--no-interactive")
    expect(toShellLine(argv)).toContain("gemini-api generate")
    expect(toShellLine(argv)).not.toContain("api-key")
  })

  test("never forwards api-key from form values", async () => {
    const usage = await Bun.file(join(root, "fixtures/usage.kdl")).text()
    const generate = findCommand(commandsFromUsage(usage), ["generate"])
    const argv = buildArgv(
      ["generate"],
      [
        ...commandFormFields(generate!),
        {
          id: "flag:api-key",
          name: "api-key",
          label: "api-key",
          type: "string",
          source: "flag",
          flag: "--api-key",
          takesValue: true,
        },
      ],
      {
        "arg:prompt": "hi",
        "flag:api-key": "AIzaShouldNotLeak",
      },
      { dryRun: true },
    )
    expect(argv.join(" ")).not.toContain("AIza")
    expect(argv.join(" ")).not.toContain("api-key")
  })
})

describe("usage parser", () => {
  test("reads the captured command tree", async () => {
    const usage = await Bun.file(join(root, "fixtures/usage.kdl")).text()
    const commands = commandsFromUsage(usage)
    expect(findCommand(commands, ["generate"])?.hasSchema).toBe(true)
    expect(findCommand(commands, ["image"])?.flags.some((f) => f.name === "aspect-ratio")).toBe(
      true,
    )
    expect(findCommand(commands, ["agent", "run"])?.path).toEqual(["agent", "run"])
    expect(findCommand(commands, ["analyze"])?.hasSchema).toBe(false)
  })
})
