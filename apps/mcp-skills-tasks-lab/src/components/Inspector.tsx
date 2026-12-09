import { useCallback, useEffect, useMemo, useState } from "react"
import {
  cancelTask,
  getTask,
  listSkills,
  restoreSkills,
  startResearch,
  tamperSkill,
  updateTask,
} from "@/lib/api"
import type { SkillFileView, SkillView, TaskPayload, TaskStatus } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"

const LIVE: ReadonlySet<TaskStatus> = new Set(["working", "input_required"])

export function Inspector() {
  const [skills, setSkills] = useState<SkillView[]>([])
  const [selectedName, setSelectedName] = useState<string>()
  const [selectedFile, setSelectedFile] = useState<string>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState<string>()
  const [topic, setTopic] = useState("MCP Skills and Tasks")
  const [focus, setFocus] = useState("digest verification")
  const [payload, setPayload] = useState<TaskPayload>()
  const [history, setHistory] = useState<TaskPayload[]>([])

  const selected = skills.find((skill) => skill.name === selectedName) ?? skills[0]
  const file =
    selected?.files.find((item) => item.uri === selectedFile) ?? selected?.files[0]

  const load = useCallback(async () => {
    const data = await listSkills()
    setSkills(data.skills)
    setSelectedName((current) => current ?? data.skills[0]?.name)
  }, [])

  useEffect(() => {
    load().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : String(cause))
    })
  }, [load])

  useEffect(() => {
    const taskId = payload?.task.taskId
    const status = payload?.task.status
    if (!taskId || !status || !LIVE.has(status)) return
    const interval = window.setInterval(() => {
      getTask(taskId)
        .then((next) => {
          setPayload(next)
        })
        .catch((cause: unknown) => {
          setError(cause instanceof Error ? cause.message : String(cause))
        })
    }, payload?.task.pollIntervalMs ?? 400)
    return () => window.clearInterval(interval)
  }, [payload?.task.taskId, payload?.task.status, payload?.task.pollIntervalMs])

  useEffect(() => {
    if (!payload) return
    if (LIVE.has(payload.task.status)) return
    setHistory((current) => {
      if (current.some((item) => item.task.taskId === payload.task.taskId)) {
        return current.map((item) =>
          item.task.taskId === payload.task.taskId ? payload : item,
        )
      }
      return [payload, ...current].slice(0, 4)
    })
  }, [payload])

  const allVerified = selected?.files.every((item) => item.verified) ?? false

  async function onTamper() {
    if (!file) return
    setBusy("tamper")
    setError(undefined)
    try {
      await tamperSkill(file.uri)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(undefined)
    }
  }

  async function onRestore() {
    setBusy("restore")
    setError(undefined)
    try {
      const data = await restoreSkills()
      setSkills(data.skills)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(undefined)
    }
  }

  async function onStart() {
    setBusy("start")
    setError(undefined)
    try {
      const next = await startResearch(topic)
      setPayload(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(undefined)
    }
  }

  async function onInput() {
    if (!payload) return
    setBusy("input")
    setError(undefined)
    try {
      const next = await updateTask(payload.task.taskId, focus)
      setPayload(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(undefined)
    }
  }

  async function onCancel() {
    if (!payload) return
    setBusy("cancel")
    setError(undefined)
    try {
      const next = await cancelTask(payload.task.taskId)
      setPayload(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(undefined)
    }
  }

  const brief = useMemo(() => {
    const text = payload?.task.result?.content?.[0]?.text
    return text ?? ""
  }, [payload])

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-5">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Local MCP lab · no API keys
          </p>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl font-medium">
                MCP Skills + Tasks
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                A server publishes Agent Skills with SHA-256 digests. A slow{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">research</code>{" "}
                tool returns a task handle, pauses for input, then completes — or you cancel it.
              </p>
            </div>
            {error ? (
              <Badge variant="destructive">{error}</Badge>
            ) : (
              <Badge variant="outline">inspector ↔ in-process MCP</Badge>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Skills catalog</CardTitle>
            <CardDescription>
              Listed through <code>SkillsClient</code>. Tamper mutates a working copy
              only — the published folder stays intact.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <Button
                  key={skill.uri}
                  size="sm"
                  variant={skill.name === selected?.name ? "default" : "outline"}
                  onClick={() => {
                    setSelectedName(skill.name)
                    setSelectedFile(skill.files[0]?.uri)
                  }}
                >
                  {skill.name}
                </Button>
              ))}
            </div>
            {selected ? (
              <>
                <p className="text-sm text-muted-foreground">{selected.description}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={allVerified ? "default" : "destructive"}>
                    {allVerified ? "verification pass" : "verification fail"}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!file || busy === "tamper"}
                    onClick={() => void onTamper()}
                  >
                    Tamper copy
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy === "restore"}
                    onClick={() => void onRestore()}
                  >
                    Restore
                  </Button>
                </div>
                <div className="grid min-w-0 gap-3 md:grid-cols-[11rem_minmax(0,1fr)]">
                  <ScrollArea className="h-64 rounded-lg border">
                    <ul className="p-2 text-sm">
                      {selected.files.map((item) => (
                        <li key={item.uri}>
                          <button
                            type="button"
                            className="flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 text-left hover:bg-muted"
                            onClick={() => setSelectedFile(item.uri)}
                          >
                            <span className="min-w-0 truncate font-mono text-xs">{item.path}</span>
                            <FileBadge file={item} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </ScrollArea>
                  <FileDetail file={file} />
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Loading skills…</p>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Tasks timeline</CardTitle>
            <CardDescription>
              <code>research</code> → <code>working</code> → <code>input_required</code>{" "}
              → <code>completed</code> or <code>cancelled</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="Topic"
                aria-label="Research topic"
              />
              <Button disabled={busy === "start"} onClick={() => void onStart()}>
                Start research
              </Button>
            </div>

            {payload ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={payload.task.status} />
                  <span className="font-mono text-xs text-muted-foreground">
                    {payload.task.taskId}
                  </span>
                </div>
                <ol className="space-y-2">
                  {payload.timeline.map((event, index) => (
                    <li key={`${event.at}-${index}`} className="flex gap-3 text-sm">
                      <StatusBadge status={event.status} />
                      <div>
                        <p>{event.message}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {event.at}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
                {payload.task.status === "input_required" ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={focus}
                      onChange={(event) => setFocus(event.target.value)}
                      placeholder="Focus for the brief"
                      aria-label="Task input"
                    />
                    <Button
                      disabled={busy === "input"}
                      onClick={() => void onInput()}
                    >
                      Send input
                    </Button>
                  </div>
                ) : null}
                {LIVE.has(payload.task.status) ? (
                  <Button
                    variant="destructive"
                    disabled={busy === "cancel"}
                    onClick={() => void onCancel()}
                  >
                    Cancel task
                  </Button>
                ) : null}
                {brief ? (
                  <Textarea readOnly value={brief} className="min-h-32 font-mono text-xs" />
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Start a job to watch the state machine. Each working phase defaults to 8s
                (<code>RESEARCH_PHASE_MS</code>).
              </p>
            )}

            {history.length > 0 ? (
              <div className="border-t pt-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">
                  Recent terminal tasks
                </p>
                <ul className="space-y-1 text-sm">
                  {history.map((item) => (
                    <li key={item.task.taskId} className="flex items-center gap-2">
                      <StatusBadge status={item.task.status} />
                      <span className="truncate font-mono text-xs text-muted-foreground">
                        {item.task.taskId}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

function FileBadge({ file }: { file: SkillFileView }) {
  return (
    <Badge variant={file.verified ? "secondary" : "destructive"} className="shrink-0">
      {file.verified ? "pass" : "fail"}
    </Badge>
  )
}

function FileDetail({ file }: { file?: SkillFileView }) {
  if (!file) {
    return (
      <div className="rounded-lg border p-3 text-sm text-muted-foreground">
        Select a file
      </div>
    )
  }
  const verify = file.verify
  return (
    <div className="flex h-64 min-w-0 flex-col overflow-hidden rounded-lg border">
      <div className="border-b px-3 py-2 text-xs">
        <p className="font-mono break-all">{file.uri}</p>
        <p className="mt-1 font-mono break-all text-muted-foreground">
          published · {file.size} B · {file.digest}
        </p>
        <p
          className={`font-mono break-all ${verify.ok ? "text-muted-foreground" : "text-destructive"}`}
        >
          working · {verify.size} B · {verify.digest || "—"} ·{" "}
          {verify.ok ? "match" : `fail (${verify.reason})`}
        </p>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <pre className="p-3 font-mono text-xs whitespace-pre-wrap">{file.text}</pre>
      </ScrollArea>
    </div>
  )
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const variant =
    status === "completed"
      ? "default"
      : status === "cancelled" || status === "failed"
        ? "destructive"
        : status === "input_required"
          ? "outline"
          : "secondary"
  return <Badge variant={variant}>{status}</Badge>
}
