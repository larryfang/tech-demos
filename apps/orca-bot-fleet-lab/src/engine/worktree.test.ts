import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { git } from "./git.ts"
import {
  createTaskWorktree,
  ensureSandbox,
  removeTaskWorktree,
  worktreeDiff,
} from "./worktree.ts"

const dirs: string[] = []

async function tempData(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "orca-lab-"))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

describe("worktree manager", () => {
  test("seeds a scratch git repo and adds an isolated worktree branch", async () => {
    const dataDir = await tempData()
    const sandbox = await ensureSandbox(dataDir)
    const { path: worktreePath, branch } = await createTaskWorktree(
      dataDir,
      "tfixture1",
    )

    expect(branch).toBe("lab/tfixture1")
    expect(worktreePath).toContain("worktrees/tfixture1")
    const root = await git(sandbox, ["rev-parse", "--show-toplevel"])
    expect(path.resolve(root)).toBe(path.resolve(sandbox))

    const checkout = await readFile(
      path.join(worktreePath, "src/api/checkout.ts"),
      "utf8",
    )
    expect(checkout).toContain("cart exploded")

    const readme = await readFile(path.join(sandbox, "README.md"), "utf8")
    expect(readme).toContain("Northwind Harbor")
  })

  test("diff includes a file written only in the worktree", async () => {
    const dataDir = await tempData()
    const { path: worktreePath } = await createTaskWorktree(dataDir, "tfixture2")
    await writeFile(
      path.join(worktreePath, "src/api/checkout.ts"),
      "export function checkout() { return { ok: true } }\n",
      "utf8",
    )
    const diff = await worktreeDiff(dataDir, "tfixture2")
    expect(diff).toContain("src/api/checkout.ts")
    expect(diff).toContain("return { ok: true }")
    expect(diff).toContain("-")
  })

  test("remove deletes the worktree so a new task can reuse the id", async () => {
    const dataDir = await tempData()
    await createTaskWorktree(dataDir, "tfixture3")
    await removeTaskWorktree(dataDir, "tfixture3")
    const again = await createTaskWorktree(dataDir, "tfixture3")
    expect(again.branch).toBe("lab/tfixture3")
  })

  test("stays isolated when the data dir sits inside another git checkout", async () => {
    const parent = await tempData()
    await git(parent, ["init", "-b", "main"])
    await git(parent, ["config", "user.name", "outer"])
    await git(parent, ["config", "user.email", "outer@example.test"])
    await writeFile(path.join(parent, "README"), "outer\n", "utf8")
    await git(parent, ["add", "."])
    await git(parent, ["commit", "-m", "outer"])

    const dataDir = path.join(parent, "nested-data")
    const sandbox = await ensureSandbox(dataDir)
    const root = await git(sandbox, ["rev-parse", "--show-toplevel"])
    expect(path.resolve(root)).toBe(path.resolve(sandbox))

    const { path: worktreePath } = await createTaskWorktree(dataDir, "tnest")
    const wtRoot = await git(worktreePath, ["rev-parse", "--show-toplevel"])
    expect(path.resolve(wtRoot)).toBe(path.resolve(worktreePath))
    expect(await git(parent, ["worktree", "list"])).not.toContain("tnest")
  })
})
