import { spawn } from "node:child_process"
import { DEFAULT_BOTS } from "../fixtures/bots.ts"
import { MOCK_ISSUES } from "../fixtures/issues.ts"
import type {
  Bot,
  LineComment,
  MockIssue,
  Task,
  TimelineEvent,
  TimelineKind,
} from "../types.ts"
import { routeIssue } from "./router.ts"
import { loadState, saveBots, saveComments, saveTasks } from "./store.ts"
import { applyFixturePatch, stubStepsForIssue } from "./stub-agent.ts"
import { createTaskWorktree, removeTaskWorktree } from "./worktree.ts"

export type LabHub = {
  dataDir: string
  agentCmd: string | null
  ready: () => Promise<void>
  getBots: () => Bot[]
  setBots: (bots: Bot[]) => Promise<void>
  getTasks: () => Task[]
  getTask: (id: string) => Task | undefined
  getComments: (taskId?: string) => LineComment[]
  addComment: (comment: LineComment) => Promise<void>
  subscribe: (taskId: string, send: (event: TimelineEvent) => void) => () => void
  previewRoute: (
    issueId: string,
    overrideBotId?: string,
  ) => ReturnType<typeof routeIssue>
  getIssue: (id: string) => MockIssue | undefined
  issues: MockIssue[]
  dispatch: (issueId: string, overrideBotId?: string) => Promise<Task>
  cleanup: (taskId: string) => Promise<Task>
  reset: () => Promise<void>
}

function newId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function agentCmdFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const raw = env.ORCA_LAB_AGENT_CMD?.trim()
  return raw ? raw : null
}

export function createHub(
  dataDir: string,
  env: NodeJS.ProcessEnv = process.env,
): LabHub {
  const listeners = new Map<string, Set<(event: TimelineEvent) => void>>()
  let bots: Bot[] = structuredClone(DEFAULT_BOTS)
  let tasks: Task[] = []
  let comments: LineComment[] = []
  let ready: Promise<void> | null = null
  const agentCmd = agentCmdFromEnv(env)

  async function persistTasks(): Promise<void> {
    await saveTasks(dataDir, tasks)
  }

  function ensureReady(): Promise<void> {
    if (!ready) {
      ready = loadState(dataDir).then((state) => {
        bots = state.bots
        tasks = state.tasks
        comments = state.comments
      })
    }
    return ready
  }

  function emit(task: Task, kind: TimelineKind, message: string): TimelineEvent {
    const event: TimelineEvent = {
      id: newId("e"),
      at: Date.now(),
      kind,
      message,
    }
    task.events.push(event)
    const subs = listeners.get(task.id)
    if (subs) {
      for (const send of subs) send(event)
    }
    return event
  }

  function issueOrThrow(issueId: string): MockIssue {
    const found = MOCK_ISSUES.find((row) => row.id === issueId)
    if (!found) throw new Error(`Unknown issue ${issueId}`)
    return found
  }

  async function runStub(task: Task): Promise<void> {
    for (const step of stubStepsForIssue(task.issueId)) {
      await sleep(280)
      emit(task, "agent", step.message)
      if (step.apply) {
        const written = await applyFixturePatch(task.worktreePath, task.issueId)
        emit(task, "log", `Wrote ${written.join(", ")}`)
      }
      await persistTasks()
    }
  }

  async function runCli(task: Task, cmd: string): Promise<void> {
    const issue = issueOrThrow(task.issueId)
    emit(task, "agent", `Spawn ORCA_LAB_AGENT_CMD in ${task.worktreePath}`)
    await persistTasks()
    const prompt = [
      `Bot: ${task.botName} (${task.modelRoute})`,
      `Issue: ${issue.key} ${issue.title}`,
      "",
      issue.body,
      "",
      `Paths: ${issue.paths.join(", ")}`,
    ].join("\n")

    await new Promise<void>((resolve, reject) => {
      const child = spawn("sh", ["-c", cmd], {
        cwd: task.worktreePath,
        env: {
          ...process.env,
          ORCA_LAB_ISSUE_ID: issue.id,
          ORCA_LAB_ISSUE_KEY: issue.key,
          ORCA_LAB_ISSUE_TITLE: issue.title,
          ORCA_LAB_BOT_NAME: task.botName,
          ORCA_LAB_MODEL_ROUTE: task.modelRoute,
        },
        stdio: ["pipe", "pipe", "pipe"],
      })
      child.stdin?.write(prompt)
      child.stdin?.end()
      const onChunk = (buf: Buffer, stream: string) => {
        for (const line of buf.toString("utf8").split(/\r?\n/)) {
          if (line.trim()) emit(task, "log", `[${stream}] ${line}`)
        }
        void persistTasks()
      }
      child.stdout?.on("data", (buf: Buffer) => onChunk(buf, "out"))
      child.stderr?.on("data", (buf: Buffer) => onChunk(buf, "err"))
      child.on("error", reject)
      child.on("close", (code) => {
        if (code === 0) resolve()
        else reject(new Error(`agent exited ${code}`))
      })
    })
  }

  async function runTask(task: Task): Promise<void> {
    try {
      task.status = "running"
      emit(task, "routed", task.decision.summary)
      await persistTasks()

      const worktree = await createTaskWorktree(dataDir, task.id)
      task.worktreePath = worktree.path
      task.branch = worktree.branch
      emit(task, "worktree_created", `${worktree.branch} at ${worktree.path}`)
      await persistTasks()

      if (task.agentMode === "cli" && agentCmd) {
        await runCli(task, agentCmd)
      } else {
        await runStub(task)
      }

      task.status = "done"
      emit(task, "done", "Worktree ready for diff review")
      await persistTasks()
    } catch (error) {
      task.status = "failed"
      emit(
        task,
        "failed",
        error instanceof Error ? error.message : "run failed",
      )
      await persistTasks()
    }
  }

  return {
    dataDir,
    agentCmd,
    ready: ensureReady,
    getBots: () => bots,
    async setBots(next) {
      await ensureReady()
      bots = next
      await saveBots(dataDir, bots)
    },
    getTasks: () => tasks,
    getTask: (id) => tasks.find((row) => row.id === id),
    getComments: (taskId) =>
      taskId ? comments.filter((row) => row.taskId === taskId) : comments,
    async addComment(comment) {
      await ensureReady()
      comments = [...comments, comment]
      await saveComments(dataDir, comments)
    },
    subscribe(taskId, send) {
      let set = listeners.get(taskId)
      if (!set) {
        set = new Set()
        listeners.set(taskId, set)
      }
      set.add(send)
      return () => {
        set.delete(send)
      }
    },
    previewRoute(issueId, overrideBotId) {
      return routeIssue(issueOrThrow(issueId), bots, overrideBotId)
    },
    getIssue: (id) => MOCK_ISSUES.find((row) => row.id === id),
    issues: MOCK_ISSUES,
    async dispatch(issueId, overrideBotId) {
      await ensureReady()
      const issue = issueOrThrow(issueId)
      const roster = bots.length > 0 ? bots : DEFAULT_BOTS
      const decision = routeIssue(issue, roster, overrideBotId)
      const id = newId("t")
      const task: Task = {
        id,
        issueId: issue.id,
        issueKey: issue.key,
        issueTitle: issue.title,
        botId: decision.botId,
        botName: decision.botName,
        modelRoute: decision.modelRoute,
        overrideBotId,
        status: "queued",
        branch: "",
        worktreePath: "",
        createdAt: Date.now(),
        decision,
        events: [],
        agentMode: agentCmd ? "cli" : "stub",
      }
      emit(task, "queued", `Queued ${issue.key} for ${decision.botName}`)
      tasks = [task, ...tasks]
      await persistTasks()
      void runTask(task)
      return task
    },
    async cleanup(taskId) {
      await ensureReady()
      const task = tasks.find((row) => row.id === taskId)
      if (!task) throw new Error(`Unknown task ${taskId}`)
      await removeTaskWorktree(dataDir, task.id)
      task.status = "cleaned"
      task.worktreePath = ""
      emit(task, "log", "Worktree removed")
      await persistTasks()
      return task
    },
    async reset() {
      await ensureReady()
      for (const task of tasks) {
        if (task.status !== "cleaned") {
          try {
            await removeTaskWorktree(dataDir, task.id)
          } catch {
            // still reset state
          }
        }
      }
      bots = structuredClone(DEFAULT_BOTS)
      tasks = []
      comments = []
      await saveBots(dataDir, bots)
      await saveTasks(dataDir, tasks)
      await saveComments(dataDir, comments)
    },
  }
}
