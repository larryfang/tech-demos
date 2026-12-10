import { useEffect, useMemo, useState } from "react"
import {
  addComment,
  bootstrap,
  cleanupTask,
  dispatchTask,
  fetchDiff,
  previewRoute,
  resetLab,
  saveBots,
  subscribeTask,
} from "@/api/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BotRoster } from "@/features/bots/BotRoster"
import { FleetBoard } from "@/features/fleet/FleetBoard"
import { IssuePicker } from "@/features/issues/IssuePicker"
import { DiffPane } from "@/features/review/DiffPane"
import { RouteExplain } from "@/features/routing/RouteExplain"
import { Timeline } from "@/features/run/Timeline"
import type {
  Bot,
  DiffFile,
  LabStatus,
  LineComment,
  MockIssue,
  RouteDecision,
  Task,
} from "@/types"

export default function App() {
  const [status, setStatus] = useState<LabStatus | null>(null)
  const [bots, setBots] = useState<Bot[]>([])
  const [issues, setIssues] = useState<MockIssue[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [comments, setComments] = useState<LineComment[]>([])
  const [issueId, setIssueId] = useState("gh-412")
  const [overrideBotId, setOverrideBotId] = useState("")
  const [decision, setDecision] = useState<RouteDecision | null>(null)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [files, setFiles] = useState<DiffFile[]>([])
  const [saving, setSaving] = useState(false)
  const [dispatching, setDispatching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedTask = useMemo(
    () => tasks.find((task) => task.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  )
  const taskComments = useMemo(
    () => comments.filter((row) => row.taskId === selectedTaskId),
    [comments, selectedTaskId],
  )

  useEffect(() => {
    void bootstrap()
      .then((data) => {
        setStatus(data.status)
        setBots(data.bots)
        setIssues(data.issues)
        setTasks(data.tasks)
        setComments(data.comments)
        if (data.tasks[0]) setSelectedTaskId(data.tasks[0].id)
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "bootstrap failed")
      })
  }, [])

  useEffect(() => {
    if (!issueId) return
    void previewRoute(issueId, overrideBotId || undefined)
      .then(setDecision)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "route failed")
      })
  }, [issueId, overrideBotId, bots])

  useEffect(() => {
    if (!selectedTaskId) return
    return subscribeTask(selectedTaskId, {
      onTask(task) {
        setTasks((current) => {
          const index = current.findIndex((row) => row.id === task.id)
          if (index === -1) return [task, ...current]
          const next = current.slice()
          next[index] = task
          return next
        })
      },
    })
  }, [selectedTaskId])

  useEffect(() => {
    if (!selectedTask?.worktreePath || selectedTask.status === "cleaned") {
      setFiles([])
      return
    }
    void fetchDiff(selectedTask.id)
      .then((payload) => setFiles(payload.files))
      .catch(() => setFiles([]))
  }, [selectedTask])

  async function handleDispatch() {
    setDispatching(true)
    setError(null)
    try {
      const task = await dispatchTask(issueId, overrideBotId || undefined)
      setTasks((current) => [
        task,
        ...current.filter((row) => row.id !== task.id),
      ])
      setSelectedTaskId(task.id)
      setFiles([])
    } catch (err) {
      setError(err instanceof Error ? err.message : "dispatch failed")
    } finally {
      setDispatching(false)
    }
  }

  async function handleSaveBots() {
    setSaving(true)
    setError(null)
    try {
      const next = await saveBots(bots)
      setBots(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : "save failed")
    } finally {
      setSaving(false)
    }
  }

  async function handleCleanup(id: string) {
    try {
      const task = await cleanupTask(id)
      setTasks((current) => current.map((row) => (row.id === id ? task : row)))
      if (selectedTaskId === id) setFiles([])
    } catch (err) {
      setError(err instanceof Error ? err.message : "cleanup failed")
    }
  }

  async function handleReset() {
    await resetLab()
    setSelectedTaskId(null)
    setFiles([])
    setOverrideBotId("")
    const data = await bootstrap()
    setStatus(data.status)
    setBots(data.bots)
    setIssues(data.issues)
    setTasks(data.tasks)
    setComments(data.comments)
  }

  return (
    <div className="min-h-svh bg-background">
      <div className="mx-auto flex max-w-[96rem] flex-col gap-4 px-4 py-5 lg:px-6">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                Bot Fleet Lab
              </h1>
              <Badge variant="outline">
                {status?.agentCmdConfigured ? "CLI agent ready" : "stub agent"}
              </Badge>
              <Badge variant="secondary">fixture-first</Badge>
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Homage to Orca Bots: you pick the model route, the router shows
              why, each task gets a real git worktree. Inspired by{" "}
              <a
                className="underline underline-offset-2"
                href="https://github.com/stablyai/orca"
              >
                stablyai/orca
              </a>
              . Original demo — no vendored source.
            </p>
          </div>
          <Button variant="outline" onClick={() => void handleReset()}>
            Reset lab
          </Button>
        </header>

        {error ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(16rem,20rem)_minmax(18rem,1fr)_minmax(16rem,20rem)]">
          <BotRoster
            bots={bots}
            onChange={setBots}
            onSave={() => void handleSaveBots()}
            saving={saving}
          />
          <div className="grid gap-4">
            <IssuePicker
              issues={issues}
              selectedId={issueId}
              onSelect={setIssueId}
            />
            <RouteExplain
              decision={decision}
              bots={bots}
              overrideBotId={overrideBotId}
              onOverride={setOverrideBotId}
              onDispatch={() => void handleDispatch()}
              dispatching={dispatching}
            />
          </div>
          <FleetBoard
            tasks={tasks}
            selectedId={selectedTaskId}
            onSelect={setSelectedTaskId}
            onCleanup={(id) => void handleCleanup(id)}
          />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Timeline task={selectedTask} />
          <DiffPane
            files={files}
            comments={taskComments}
            disabled={selectedTask?.status === "cleaned"}
            onComment={async (path, line, body) => {
              if (!selectedTaskId) return
              const comment = await addComment(selectedTaskId, {
                path,
                line,
                body,
              })
              setComments((current) => [...current, comment])
            }}
          />
        </div>
      </div>
    </div>
  )
}
