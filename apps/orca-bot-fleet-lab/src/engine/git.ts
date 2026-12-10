import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

const GIT_IDENTITY = {
  GIT_AUTHOR_NAME: "Fleet Lab",
  GIT_AUTHOR_EMAIL: "lab@orca-bot-fleet.local",
  GIT_COMMITTER_NAME: "Fleet Lab",
  GIT_COMMITTER_EMAIL: "lab@orca-bot-fleet.local",
}

export async function git(
  cwd: string,
  args: string[],
  extraEnv: NodeJS.ProcessEnv = {},
): Promise<string> {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
      env: {
        ...process.env,
        ...GIT_IDENTITY,
        GIT_TERMINAL_PROMPT: "0",
        ...extraEnv,
      },
    })
    return stdout.trim()
  } catch (error) {
    const err = error as { stderr?: string; message?: string }
    const detail = err.stderr?.trim() || err.message || "git failed"
    throw new Error(`git ${args.join(" ")}: ${detail}`)
  }
}
