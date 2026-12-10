import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { patchForIssue } from "../fixtures/patches.ts"

export type AgentStep = {
  message: string
  apply?: boolean
}

export function stubStepsForIssue(issueId: string): AgentStep[] {
  return [
    { message: `Read fixture issue ${issueId}` },
    { message: "Inspect sandbox files in the task worktree" },
    { message: "Apply deterministic fixture patch", apply: true },
    { message: "Skip live model call (stub agent)" },
  ]
}

export async function applyFixturePatch(
  worktreePath: string,
  issueId: string,
): Promise<string[]> {
  const files = patchForIssue(issueId)
  const written: string[] = []
  for (const file of files) {
    const full = path.join(worktreePath, file.path)
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, file.contents, "utf8")
    written.push(file.path)
  }
  return written
}
