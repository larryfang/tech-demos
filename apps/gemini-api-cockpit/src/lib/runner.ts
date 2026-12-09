import type { RunMode } from "./types"

export const LIVE_COMMANDS = new Set(["generate", "image"])

export type Runtime = {
  binaryPath: string | null
  hasKey: boolean
}

export function isLiveCommand(path: string[]): boolean {
  return path.length === 1 && LIVE_COMMANDS.has(path[0] ?? "")
}

export function decideRun(
  runtime: Runtime,
  path: string[],
  liveRequested: boolean,
): { mode: RunMode; reason: string } {
  const wantsLive = liveRequested && isLiveCommand(path)
  if (wantsLive && runtime.binaryPath && runtime.hasKey) {
    return { mode: "live", reason: "GEMINI_API_KEY is set; spawning gemini-api." }
  }
  if (runtime.binaryPath) {
    if (wantsLive && !runtime.hasKey) {
      return {
        mode: "dry-run",
        reason: "No GEMINI_API_KEY — live generate/image is disabled. Running --dry-run.",
      }
    }
    return {
      mode: "dry-run",
      reason: "Spawning gemini-api --dry-run (no network, credentials redacted).",
    }
  }
  return {
    mode: "fixture",
    reason: "gemini-api is not on PATH — using committed fixtures. Dry-run inspector still works.",
  }
}

export function fixtureNameFor(path: string[], values: Record<string, unknown>): string {
  const key = path.join(" ")
  const model = String(values["flag:model"] ?? "")
  if (key === "generate" && model.includes("hydrogen")) return "generate-hydrogen"
  const map: Record<string, string> = {
    generate: "generate",
    image: "image",
    analyze: "analyze",
    tts: "tts",
    "models list": "models-list",
    "agent run": "agent-run",
  }
  return map[key] ?? "generate"
}

export function statusMode(runtime: Runtime): {
  mode: "fixture" | "dry-run" | "live-ready"
  banner: string
} {
  if (!runtime.binaryPath && !runtime.hasKey) {
    return {
      mode: "fixture",
      banner:
        "No gemini-api binary and no GEMINI_API_KEY. Exploring committed --usage / --schema / --dry-run fixtures.",
    }
  }
  if (!runtime.binaryPath) {
    return {
      mode: "fixture",
      banner:
        "GEMINI_API_KEY is set in this shell, but gemini-api is not on PATH. Install the CLI to spawn real dry-runs and live generate/image.",
    }
  }
  if (!runtime.hasKey) {
    return {
      mode: "dry-run",
      banner:
        "gemini-api is on PATH, but GEMINI_API_KEY is unset. Dry-run is live against the binary; generate/image live runs stay locked.",
    }
  }
  return {
    mode: "live-ready",
    banner:
      "Live mode unlocked for generate (streamed text) and image (gallery). Other commands stay dry-run only.",
  }
}
