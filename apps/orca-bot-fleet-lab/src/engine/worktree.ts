import { access, mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { SANDBOX_COMMIT, SANDBOX_FILES } from "../fixtures/sandbox.ts"
import { git } from "./git.ts"

async function pathExists(target: string): Promise<boolean> {
  try {
    await access(target)
    return true
  } catch {
    return false
  }
}

export type LabPaths = {
  dataDir: string
  sandboxDir: string
  worktreesDir: string
}

export function labPaths(dataDir: string): LabPaths {
  return {
    dataDir,
    sandboxDir: path.join(dataDir, "sandbox"),
    worktreesDir: path.join(dataDir, "worktrees"),
  }
}

export function taskBranch(taskId: string): string {
  return `lab/${taskId}`
}

export function taskWorktreePath(dataDir: string, taskId: string): string {
  return path.join(labPaths(dataDir).worktreesDir, taskId)
}

let sandboxLock: Promise<string> | null = null

export async function ensureSandbox(dataDir: string): Promise<string> {
  if (!sandboxLock) {
    sandboxLock = initSandbox(dataDir).finally(() => {
      sandboxLock = null
    })
  }
  return sandboxLock
}

async function initSandbox(dataDir: string): Promise<string> {
  const { sandboxDir, worktreesDir } = labPaths(dataDir)
  await mkdir(sandboxDir, { recursive: true })
  await mkdir(worktreesDir, { recursive: true })

  // Must be its own repo — cwd is inside the tech-demos worktree, so a bare
  // `git rev-parse` would otherwise succeed against the parent checkout.
  const gitDir = path.join(sandboxDir, ".git")
  if (await pathExists(gitDir)) {
    const toplevel = await git(sandboxDir, ["rev-parse", "--show-toplevel"])
    if (path.resolve(toplevel) === path.resolve(sandboxDir)) {
      return sandboxDir
    }
  }

  await git(sandboxDir, ["init", "-b", "main"])
  await git(sandboxDir, ["config", "user.name", "Fleet Lab"])
  await git(sandboxDir, ["config", "user.email", "lab@orca-bot-fleet.local"])

  for (const [rel, contents] of Object.entries(SANDBOX_FILES)) {
    const full = path.join(sandboxDir, rel)
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, contents, "utf8")
  }

  await git(sandboxDir, ["add", "."])
  await git(sandboxDir, ["commit", "-m", SANDBOX_COMMIT])
  return sandboxDir
}

export async function createTaskWorktree(
  dataDir: string,
  taskId: string,
): Promise<{ path: string; branch: string }> {
  const sandboxDir = await ensureSandbox(dataDir)
  const branch = taskBranch(taskId)
  const dest = taskWorktreePath(dataDir, taskId)
  await mkdir(path.dirname(dest), { recursive: true })
  await git(sandboxDir, ["worktree", "add", "-b", branch, dest, "main"])
  return { path: dest, branch }
}

export async function removeTaskWorktree(
  dataDir: string,
  taskId: string,
): Promise<void> {
  const sandboxDir = await ensureSandbox(dataDir)
  const dest = taskWorktreePath(dataDir, taskId)
  const branch = taskBranch(taskId)
  try {
    await git(sandboxDir, ["worktree", "remove", "--force", dest])
  } catch {
    try {
      await git(sandboxDir, ["worktree", "remove", "--force", taskId])
    } catch {
      // already gone
    }
  }
  try {
    await git(sandboxDir, ["branch", "-D", branch])
  } catch {
    // branch may already be gone with the worktree
  }
}

export async function worktreeDiff(
  dataDir: string,
  taskId: string,
): Promise<string> {
  const dest = taskWorktreePath(dataDir, taskId)
  return git(dest, ["diff", "--no-ext-diff", "--no-color", "main"])
}

export async function listWorktrees(dataDir: string): Promise<string> {
  const sandboxDir = await ensureSandbox(dataDir)
  return git(sandboxDir, ["worktree", "list"])
}
