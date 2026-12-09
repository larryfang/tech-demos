import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { formatMs, formatRtf, formatWer } from "@/lib/rtf"
import type {
  DiffOp,
  EngineId,
  EngineStatus,
  SampleClip,
  TranscriptResult,
} from "@/lib/types"
import { wordErrorRate } from "@/lib/wer"
import { cn } from "@/lib/utils"

const LS_ENGINE = "tnl.engine"
const LS_REFERENCE = "tnl.reference"

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toFixed(2).padStart(5, "0")}`
}

export function Lab() {
  const [engines, setEngines] = useState<EngineStatus[]>([])
  const [samples, setSamples] = useState<SampleClip[]>([])
  const [engine, setEngine] = useState<EngineId>("fixture")
  const [sampleId, setSampleId] = useState<string | null>("missed-callback")
  const [file, setFile] = useState<File | null>(null)
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TranscriptResult | null>(null)
  const [reference, setReference] = useState("")
  const [loadError, setLoadError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [engineRes, sampleRes] = await Promise.all([
          fetch("/api/engines"),
          fetch("/api/samples"),
        ])
        if (!engineRes.ok || !sampleRes.ok) {
          throw new Error("API not reachable. Is `bun run dev` running the Bun server?")
        }
        const engineJson = (await engineRes.json()) as { engines: EngineStatus[] }
        const sampleJson = (await sampleRes.json()) as { samples: SampleClip[] }
        if (cancelled) return
        setEngines(engineJson.engines)
        setSamples(sampleJson.samples)
        const savedEngine = localStorage.getItem(LS_ENGINE) as EngineId | null
        const savedRef = localStorage.getItem(LS_REFERENCE)
        const fixtureOn = engineJson.engines.find((item) => item.id === "fixture")
        const pick =
          savedEngine && engineJson.engines.find((item) => item.id === savedEngine)?.available
            ? savedEngine
            : fixtureOn?.available
              ? "fixture"
              : (engineJson.engines.find((item) => item.available)?.id ?? "fixture")
        setEngine(pick)
        if (savedRef) setReference(savedRef)
        else if (sampleJson.samples[0]) setReference(sampleJson.samples[0].reference)
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err))
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [objectUrl])

  const selectedSample = samples.find((sample) => sample.id === sampleId) ?? null
  const audioSrc = objectUrl ?? (selectedSample ? `/samples/${selectedSample.filename}` : null)
  const currentEngine = engines.find((item) => item.id === engine)
  const engineReady = Boolean(currentEngine?.available)

  const wer = useMemo(() => {
    if (!result || !reference.trim()) return null
    return wordErrorRate(reference, result.text)
  }, [reference, result])

  const applyFile = useCallback((next: File, nextSampleId: string | null) => {
    setFile(next)
    setSampleId(nextSampleId)
    setResult(null)
    setError(null)
    setObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(next)
    })
  }, [])

  function pickSample(sample: SampleClip) {
    setSampleId(sample.id)
    setFile(null)
    setResult(null)
    setError(null)
    setObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setReference(sample.reference)
    localStorage.setItem(LS_REFERENCE, sample.reference)
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    const dropped = event.dataTransfer.files[0]
    if (dropped) applyFile(dropped, null)
  }

  async function toggleRecord() {
    if (recording) {
      recorderRef.current?.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : ""
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" })
        const recorded = new File([blob], "mic-recording.webm", { type: blob.type })
        applyFile(recorded, null)
        setRecording(false)
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Microphone permission denied.")
    }
  }

  async function transcribe() {
    if (!engineReady) return
    setBusy(true)
    setError(null)
    try {
      const form = new FormData()
      form.append("engine", engine)
      if (sampleId) form.append("sampleId", sampleId)
      if (file) {
        form.append("file", file)
      } else if (selectedSample) {
        const response = await fetch(`/samples/${selectedSample.filename}`)
        const blob = await response.blob()
        form.append("file", new File([blob], selectedSample.filename, { type: blob.type }))
      } else {
        throw new Error("Pick a sample, drop a file, or record from the mic.")
      }
      const response = await fetch("/api/transcribe", { method: "POST", body: form })
      const body = (await response.json()) as TranscriptResult & { error?: string }
      if (!response.ok) throw new Error(body.error || `Transcribe failed (${response.status})`)
      setResult(body)
      if (body.sampleId) {
        const match = samples.find((sample) => sample.id === body.sampleId)
        if (match && !reference.trim()) {
          setReference(match.reference)
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  function seekTo(seconds: number) {
    const el = audioRef.current
    if (!el) return
    el.currentTime = seconds
    void el.play()
  }

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">
              Sinch Voice · post-call eval
            </p>
            <h1 className="font-heading text-2xl font-medium tracking-tight">
              Transcribe Nano Lab
            </h1>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Drop a short call or voicemail, transcribe it, and score real-time factor plus
              optional WER. Default path uses bundled TTS fixtures — no GPU, binary, or API key.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">Fixture-first</Badge>
            <Badge variant="outline">Cohere Transcribe 2.0 Nano</Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {loadError ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>API unreachable</CardTitle>
              <CardDescription>{loadError}</CardDescription>
            </CardHeader>
          </Card>
        ) : null}

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Source</CardTitle>
              <CardDescription>
                Bundled clips are synthetic TTS voicemails. No real people, no PII.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid gap-2">
                {samples.map((sample) => {
                  const active = sample.id === sampleId && !file
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      data-testid={`sample-${sample.id}`}
                      onClick={() => pickSample(sample)}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left transition-colors",
                        active
                          ? "border-foreground bg-muted"
                          : "border-border hover:bg-muted/60",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{sample.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {sample.durationSec.toFixed(1)} s
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{sample.blurb}</p>
                    </button>
                  )
                })}
              </div>

              <Label
                onDragOver={(event) => event.preventDefault()}
                onDrop={onDrop}
                className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground"
              >
                Drop wav / mp3 / m4a, or click to browse
                <input
                  type="file"
                  accept="audio/wav,audio/mpeg,audio/mp4,audio/x-m4a,.wav,.mp3,.m4a"
                  className="sr-only"
                  onChange={(event) => {
                    const next = event.target.files?.[0]
                    if (next) applyFile(next, null)
                  }}
                />
              </Label>

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant={recording ? "destructive" : "outline"} onClick={() => void toggleRecord()}>
                  {recording ? "Stop recording" : "Record from mic"}
                </Button>
                {file ? (
                  <Badge variant="secondary">{file.name}</Badge>
                ) : selectedSample ? (
                  <Badge variant="outline">{selectedSample.filename}</Badge>
                ) : null}
              </div>

              {audioSrc ? (
                <audio
                  ref={audioRef}
                  controls
                  src={audioSrc}
                  className="w-full"
                  data-testid="audio-player"
                />
              ) : null}
            </CardContent>
          </Card>

          <Card data-testid="engine-selector">
            <CardHeader>
              <CardTitle>Engine</CardTitle>
              <CardDescription>
                Pluggable adapters. Unavailable engines stay visible with a reason.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {engines.map((item) => {
                const selected = item.id === engine
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`engine-${item.id}`}
                    disabled={!item.available}
                    onClick={() => {
                      setEngine(item.id)
                      localStorage.setItem(LS_ENGINE, item.id)
                    }}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left",
                      selected ? "border-foreground bg-muted" : "border-border",
                      !item.available && "cursor-not-allowed opacity-60",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{item.label}</span>
                      {item.available ? (
                        <Badge variant="secondary">Ready</Badge>
                      ) : (
                        <Badge variant="destructive">Disabled</Badge>
                      )}
                    </div>
                    {!item.available && item.reason ? (
                      <p className="mt-1 text-xs text-muted-foreground" data-testid={`engine-reason-${item.id}`}>
                        {item.reason}
                      </p>
                    ) : null}
                  </button>
                )
              })}
              <Button
                type="button"
                data-testid="transcribe-button"
                disabled={!engineReady || busy || (!file && !selectedSample)}
                onClick={() => void transcribe()}
              >
                {busy ? "Transcribing…" : "Transcribe"}
              </Button>
              {error ? (
                <p className="text-sm text-destructive" data-testid="error">
                  {error}
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Transcript</CardTitle>
              <CardDescription>
                Word timestamps from the selected engine. Click a word to seek the clip.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {result ? (
                <>
                  <div className="grid grid-cols-3 gap-2" data-testid="metrics">
                    <Metric label="Duration" value={`${result.durationSec.toFixed(2)} s`} />
                    <Metric
                      label="Processing"
                      value={formatMs(result.processingMs)}
                      testId="processing-value"
                    />
                    <Metric label="RTFx" value={formatRtf(result.rtf)} testId="rtf-value" />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Engine <span className="font-medium text-foreground">{result.engine}</span>
                    {" · "}
                    RTFx = audio duration / processing time
                  </p>
                  <ol className="max-h-72 space-y-1 overflow-auto rounded-lg border p-3" data-testid="transcript">
                    {result.words.map((word, index) => (
                      <li key={`${word.start}-${index}`}>
                        <button
                          type="button"
                          className="flex w-full items-baseline gap-3 rounded-md px-1 py-0.5 text-left hover:bg-muted"
                          onClick={() => seekTo(word.start)}
                        >
                          <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
                            {formatClock(word.start)}
                          </span>
                          <span>{word.text}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  <p className="text-sm leading-relaxed" data-testid="transcript-text">
                    {result.text}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Pick a sample and press Transcribe. The fixture engine always works offline.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Reference · WER</CardTitle>
              <CardDescription>
                Paste a reference transcript to score word error rate and see a simple diff.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Textarea
                data-testid="reference-textarea"
                value={reference}
                rows={5}
                placeholder="Paste the expected transcript…"
                onChange={(event) => {
                  setReference(event.target.value)
                  localStorage.setItem(LS_REFERENCE, event.target.value)
                }}
              />
              <div className="flex flex-wrap gap-2">
                {selectedSample ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setReference(selectedSample.reference)
                      localStorage.setItem(LS_REFERENCE, selectedSample.reference)
                    }}
                  >
                    Use sample reference
                  </Button>
                ) : null}
              </div>
              {wer && result ? (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-4 gap-2">
                    <Metric label="WER" value={formatWer(wer.wer)} testId="wer-value" />
                    <Metric label="Sub" value={String(wer.substitutions)} />
                    <Metric label="Del" value={String(wer.deletions)} />
                    <Metric label="Ins" value={String(wer.insertions)} />
                  </div>
                  <div
                    className="flex flex-wrap gap-1 rounded-lg border p-3 text-sm"
                    data-testid="wer-diff"
                  >
                    {wer.ops.map((op, index) => (
                      <DiffChip key={`${op.type}-${index}`} op={op} />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Transcribe, then paste (or load) a reference to compute WER.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

function Metric({
  label,
  value,
  testId,
}: {
  label: string
  value: string
  testId?: string
}) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <div className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="font-mono text-lg" data-testid={testId}>
        {value}
      </div>
    </div>
  )
}

function DiffChip({ op }: { op: DiffOp }) {
  if (op.type === "equal") {
    return <span className="rounded px-1">{op.hyp}</span>
  }
  if (op.type === "sub") {
    return (
      <span className="rounded bg-destructive/10 px-1">
        <s className="text-muted-foreground">{op.ref}</s> {op.hyp}
      </span>
    )
  }
  if (op.type === "del") {
    return (
      <span className="rounded bg-destructive/10 px-1 text-destructive">
        <s>{op.ref}</s>
      </span>
    )
  }
  return <span className="rounded bg-secondary px-1">{op.hyp}</span>
}
