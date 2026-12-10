import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { createTaskWorktree, worktreeDiff } from "./worktree.ts"
import { applyFixturePatch, stubStepsForIssue } from "./stub-agent.ts"

const dirs: string[] = []

async function tempData(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "orca-stub-"))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

describe("stub agent", () => {
  test("lists deterministic steps including the patch apply", () => {
    const steps = stubStepsForIssue("gh-412")
    expect(steps.some((step) => step.apply)).toBe(true)
    expect(steps[0]?.message).toContain("gh-412")
  })

  test("applies the empty-cart patch in the worktree", async () => {
    const dataDir = await tempData()
    const { path: worktreePath } = await createTaskWorktree(dataDir, "tstub1")
    const written = await applyFixturePatch(worktreePath, "gh-412")
    expect(written).toEqual(["src/api/checkout.ts"])

    const file = await readFile(
      path.join(worktreePath, "src/api/checkout.ts"),
      "utf8",
    )
    expect(file).toContain("EmptyCartError")
    expect(file).not.toContain("cart exploded")

    const diff = await worktreeDiff(dataDir, "tstub1")
    expect(diff).toContain("EmptyCartError")
    expect(diff).toContain("status = 400")
  })

  test("unknown issue has no fixture patch", async () => {
    const dataDir = await tempData()
    const { path: worktreePath } = await createTaskWorktree(dataDir, "tstub2")
    expect(applyFixturePatch(worktreePath, "no-such-issue")).rejects.toThrow(
      "No fixture patch",
    )
  })
})
