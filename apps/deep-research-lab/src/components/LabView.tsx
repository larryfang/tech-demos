import { useEffect, useMemo, useRef, useState } from "react"
import { LaneCard } from "@/components/LaneCard"
import { ReportPanel } from "@/components/ReportPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { SAMPLE_QUESTION } from "@/engine/corpus"
import type { ResearchEvent } from "@/engine/types"
import { allQuotes, applyEvent, emptyRun, type RunView } from "@/lib/run-state"

const STORAGE_KEY = "deep-research-lab:question"

type StatusPayload = {
  mock: boolean
  sampleQuestion: string
}

export function LabView() {
  const [question, setQuestion] = useState(() => {
    if (typeof window === "undefined") return SAMPLE_QUESTION
    return window.localStorage.getItem(STORAGE_KEY) ?? SAMPLE_QUESTION
  })
  const [mock, setMock] = useState(true)
  const [busy, setBusy] = useState(false)
  const [runId, setRunId] = useState<string | null>(null)
  const [view, setView] = useState<RunView>(() => emptyRun(true))
  const [error, setError] = useState<string | null>(null)
  const sourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    void fetch("/api/status", { cache: "no-store" })
      .then((response) => response.json() as Promise<StatusPayload>)
      .then((data) => setMock(data.mock))
      .catch(() => setMock(true))
  }, [])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, question)
  }, [question])

  useEffect(() => {
    if (!runId) return
    const source = new EventSource(`/api/runs/${runId}/stream`)
    sourceRef.current = source
    source.onmessage = (message) => {
      const event = JSON.parse(message.data) as ResearchEvent
      setView((current) => applyEvent(current, event))
      if (event.type === "mode") setMock(event.mock)
      if (event.type === "done" || event.type === "error") {
        setBusy(false)
        source.close()
      }
    }
    source.onerror = () => {
      setBusy(false)
      source.close()
    }
    return () => source.close()
  }, [runId])

  const quotes = useMemo(() => allQuotes(view), [view])

  async function startRun() {
    setBusy(true)
    setError(null)
    setView(emptyRun(mock))
    setRunId(null)
    sourceRef.current?.close()
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      })
      const data = (await response.json()) as { ok?: boolean; runId?: string; error?: string; mock?: boolean }
      if (!response.ok || !data.runId) {
        setError(data.error ?? "Could not start a run.")
        setBusy(false)
        return
      }
      if (typeof data.mock === "boolean") setMock(data.mock)
      setRunId(data.runId)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start a run.")
      setBusy(false)
    }
  }

  async function stall(laneId: string) {
    if (!runId) return
    await fetch(`/api/runs/${runId}/stall`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ laneId }),
    })
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-7xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
            Lead / subagent lab
          </p>
          <h1 className="font-heading text-2xl font-medium tracking-tight">Deep Research Lab</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            A lead agent splits a topic into independent lanes. Each lane searches a bundled
            corpus under a step budget, keeps source quotes, and the lead synthesizes a cited
            report — cancelling a stalled worker if you mark it.
          </p>
        </div>
        <Badge variant={mock ? "secondary" : "default"} data-mode={mock ? "mock" : "gemini"}>
          {mock ? "Mock corpus" : "Gemini plan / synthesis"}
        </Badge>
      </header>

      {mock ? (
        <div
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950"
          data-banner="mock"
        >
          No <code className="font-mono">GEMINI_API_KEY</code> in the server environment — this
          run uses bundled sample sources and scripted agents. The default demo is complete
          without a key.
        </div>
      ) : (
        <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Gemini will plan and synthesize. Search still runs over the bundled corpus.
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-3 pt-4">
          <label className="text-sm font-medium" htmlFor="question">
            Research question
          </label>
          <Textarea
            id="question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            rows={3}
            disabled={busy}
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void startRun()} disabled={busy || !question.trim()}>
              {busy ? "Researching…" : "Research"}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setQuestion(SAMPLE_QUESTION)}
            >
              Sample question
            </Button>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {view.error ? <p className="text-sm text-destructive">{view.error}</p> : null}
        </CardContent>
      </Card>

      {view.lanes.length > 0 ? (
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" data-lanes="true">
          {view.lanes.map((lane) => (
            <LaneCard key={lane.id} lane={lane} onStall={(id) => void stall(id)} />
          ))}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">
          Start a run to see 3–5 sub-question lanes, live budgets, and kept quotes.
        </p>
      )}

      {view.report ? <ReportPanel report={view.report} quotes={quotes} /> : null}
    </div>
  )
}
