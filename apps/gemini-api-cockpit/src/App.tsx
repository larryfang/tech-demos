import { useCallback, useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { loadHistory, pushHistory } from "@/lib/history"
import { isLiveCommand } from "@/lib/runner"
import { defaultValues } from "@/lib/schema-form"
import type {
  DryRunPreview,
  FormField,
  GalleryItem,
  HistoryEntry,
  RuntimeStatus,
} from "@/lib/types"
import { cn } from "@/lib/utils"

type CommandRow = {
  path: string[]
  name: string
  help: string
  hasSchema: boolean
  hasChildren: boolean
}

const PRIMARY = new Set([
  "prompt",
  "model",
  "system",
  "stream",
  "aspect-ratio",
  "image-size",
  "background",
  "store",
])

const FEATURED = ["generate", "image", "analyze", "tts", "models"]
const PRIMARY_ORDER = [
  "prompt",
  "model",
  "system",
  "stream",
  "store",
  "aspect-ratio",
  "image-size",
  "background",
]

function pathKey(path: string[]) {
  return path.join(" ")
}

export default function App() {
  const [status, setStatus] = useState<RuntimeStatus | null>(null)
  const [commands, setCommands] = useState<CommandRow[]>([])
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<string[]>(["generate"])
  const [fields, setFields] = useState<FormField[]>([])
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [preview, setPreview] = useState<DryRunPreview | null>(null)
  const [shell, setShell] = useState("")
  const [reason, setReason] = useState("")
  const [mode, setMode] = useState("")
  const [liveText, setLiveText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [gallery, setGallery] = useState<GalleryItem[]>([])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setHistory(loadHistory())
    void refreshStatus()
    void fetch("/api/commands")
      .then((r) => r.json())
      .then((data: { commands: CommandRow[] }) => setCommands(data.commands ?? []))
    void fetch("/api/gallery")
      .then((r) => r.json())
      .then((data: { items: GalleryItem[] }) => setGallery(data.items ?? []))
  }, [])

  async function refreshStatus() {
    const data = (await (await fetch("/api/status")).json()) as RuntimeStatus
    setStatus(data)
  }

  useEffect(() => {
    const key = pathKey(selected)
    if (!key) return
    void fetch(`/api/schema?path=${encodeURIComponent(selected.join("/"))}`)
      .then((r) => r.json())
      .then((data: { fields?: FormField[] }) => {
        const next = data.fields ?? []
        setFields(next)
        const defaults = defaultValues(next)
        if (key === "generate" && !defaults["arg:prompt"]) {
          defaults["arg:prompt"] = "Hello from the cockpit"
        }
        if (key === "image" && !defaults["arg:prompt"]) {
          defaults["arg:prompt"] = "A friendly robot mascot at a terminal"
        }
        setValues(defaults)
        setPreview(null)
        setLiveText("")
        setError(null)
      })
  }, [selected])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return commands.filter((c) => {
      if (c.hasChildren && c.path.length === 1) return true
      if (!q) return true
      return (
        pathKey(c.path).includes(q) ||
        c.help.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q)
      )
    })
  }, [commands, query])

  const grouped = useMemo(() => {
    const featured = FEATURED.map((name) =>
      filtered.find((c) => c.path.length === 1 && c.path[0] === name),
    ).filter((c): c is CommandRow => Boolean(c))
    const rest = filtered.filter(
      (c) => !(c.path.length === 1 && FEATURED.includes(c.path[0] ?? "")),
    )
    const groups = new Map<string, CommandRow[]>()
    if (featured.length) groups.set("featured", featured)
    for (const cmd of rest) {
      const root = cmd.path[0] ?? "other"
      const list = groups.get(root) ?? []
      list.push(cmd)
      groups.set(root, list)
    }
    return [...groups.entries()]
  }, [filtered])

  const primaryFields = fields
    .filter(
      (f) =>
        f.positional ||
        (f.source !== "schema" && PRIMARY.has(f.name) && f.name !== "body"),
    )
    .sort((a, b) => {
      const ai = PRIMARY_ORDER.indexOf(a.name)
      const bi = PRIMARY_ORDER.indexOf(b.name)
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
    })
  const extraFlags = fields.filter(
    (f) => f.source === "flag" && !f.positional && !PRIMARY.has(f.name),
  )
  const schemaFields = fields.filter((f) => f.source === "schema")
  const liveOk = Boolean(status?.hasKey && status.binary && isLiveCommand(selected))

  const setField = (id: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [id]: value }))
  }

  const run = useCallback(
    async (live: boolean) => {
      setBusy(true)
      setError(null)
      setLiveText("")
      try {
        const res = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: selected, values, live }),
        })
        const contentType = res.headers.get("content-type") ?? ""
        if (contentType.includes("text/plain")) {
          const shellHeader = decodeURIComponent(res.headers.get("X-Cockpit-Shell") ?? "")
          const reasonHeader = decodeURIComponent(res.headers.get("X-Cockpit-Reason") ?? "")
          setMode("live")
          setReason(reasonHeader)
          setShell(shellHeader)
          setPreview(null)
          const reader = res.body?.getReader()
          const decoder = new TextDecoder()
          let acc = ""
          if (reader) {
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              acc += decoder.decode(value, { stream: true })
              setLiveText(acc)
            }
          } else {
            acc = await res.text()
            setLiveText(acc)
          }
          setHistory((prev) =>
            pushHistory(prev, {
              path: selected,
              shell: shellHeader,
              mode: "live",
            }),
          )
          return
        }
        const data = (await res.json()) as {
          mode: string
          reason: string
          shell: string
          preview?: DryRunPreview
          output?: string
          error?: string
          gallery?: GalleryItem[]
        }
        if (!res.ok) throw new Error(data.error ?? "Run failed")
        setMode(data.mode)
        setReason(data.reason)
        setShell(data.shell)
        setPreview(data.preview ?? null)
        if (data.output && data.mode === "live") setLiveText(data.output)
        if (data.error) setError(data.error)
        if (data.gallery) setGallery(data.gallery)
        setHistory((prev) =>
          pushHistory(prev, {
            path: selected,
            shell: data.shell,
            mode: data.mode as HistoryEntry["mode"],
            method: data.preview?.request?.method,
            url: data.preview?.request?.url,
          }),
        )
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setBusy(false)
      }
    },
    [selected, values],
  )

  async function copyShell() {
    if (!shell) return
    await navigator.clipboard.writeText(shell)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="border-b px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] text-muted-foreground uppercase">
              gemini-api cockpit
            </p>
            <h1 className="text-lg font-medium">Explore, dry-run, then maybe go live</h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">{status?.mode ?? "loading"}</Badge>
            <Badge variant={status?.binary ? "default" : "secondary"}>
              {status?.binary ? "binary" : "no binary"}
            </Badge>
            <Badge variant={status?.hasKey ? "default" : "secondary"}>
              {status?.hasKey ? "key set" : "no key"}
            </Badge>
            {status?.version ? (
              <Badge variant="outline" className="font-mono">
                {status.version}
              </Badge>
            ) : null}
          </div>
        </div>
        {status?.banner ? (
          <p className="mt-2 rounded-md border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            {status.banner}
          </p>
        ) : null}
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[240px_minmax(0,1fr)_minmax(0,1.15fr)]">
        <aside className="border-r">
          <div className="p-3">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter commands"
              aria-label="Filter commands"
            />
          </div>
          <ScrollArea className="h-[calc(100svh-11rem)] px-2 pb-4">
            {grouped.map(([root, items]) => (
              <div key={root} className="mb-3">
                <p className="px-2 py-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                  {root}
                </p>
                <div className="flex flex-col gap-0.5">
                  {items.map((cmd) => {
                    const active = pathKey(cmd.path) === pathKey(selected)
                    return (
                      <button
                        key={pathKey(cmd.path)}
                        type="button"
                        onClick={() => setSelected(cmd.path)}
                        className={cn(
                          "rounded-md px-2 py-1.5 text-left text-sm",
                          active ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                        )}
                      >
                        <span className="font-mono text-[13px]">{pathKey(cmd.path)}</span>
                        {cmd.hasSchema ? (
                          <span className={cn("ml-2 text-[10px]", active ? "opacity-80" : "text-muted-foreground")}>
                            schema
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </ScrollArea>
        </aside>

        <section className="flex min-w-0 flex-col border-r">
          <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
            <div>
              <h2 className="font-mono text-sm">{pathKey(selected) || "pick a command"}</h2>
              <p className="text-sm text-muted-foreground">
                {commands.find((c) => pathKey(c.path) === pathKey(selected))?.help ??
                  "Form fields come from --usage flags and --schema when the command accepts --body."}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button onClick={() => void run(false)} disabled={busy}>
                {busy ? "Running…" : "Dry-run"}
              </Button>
              <Button
                variant="outline"
                onClick={() => void run(true)}
                disabled={busy || !liveOk}
                title={liveOk ? "Spawn generate/image" : "Needs binary + GEMINI_API_KEY"}
              >
                Live
              </Button>
            </div>
          </div>
          <ScrollArea className="h-[calc(100svh-14rem)] px-4 py-4">
            <div className="flex flex-col gap-4">
              {primaryFields.map((field) => (
                <FieldControl key={field.id} field={field} value={values[field.id]} onChange={setField} />
              ))}
              {extraFlags.length ? (
                <details className="rounded-lg border p-3">
                  <summary className="cursor-pointer text-sm font-medium">More flags</summary>
                  <div className="mt-3 flex flex-col gap-4">
                    {extraFlags.map((field) => (
                      <FieldControl key={field.id} field={field} value={values[field.id]} onChange={setField} />
                    ))}
                  </div>
                </details>
              ) : null}
              {schemaFields.length ? (
                <details className="rounded-lg border p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Schema body fields ({schemaFields.length})
                  </summary>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Extra ModelInteraction properties from --schema. Nested values are JSON.
                  </p>
                  <div className="mt-3 flex flex-col gap-4">
                    {schemaFields.map((field) => (
                      <FieldControl key={field.id} field={field} value={values[field.id]} onChange={setField} />
                    ))}
                  </div>
                </details>
              ) : null}
            </div>
          </ScrollArea>
        </section>

        <section className="flex min-w-0 flex-col bg-zinc-950 text-zinc-100">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3">
            <div>
              <h2 className="text-sm font-medium">Dry-run inspector</h2>
              <p className="text-xs text-zinc-400">{reason || "Run a command to preview the redacted HTTP request."}</p>
            </div>
            {mode ? (
              <Badge variant="outline" className="border-zinc-700 text-zinc-200">
                {mode}
              </Badge>
            ) : null}
          </div>
          <ScrollArea className="h-[calc(100svh-14rem)] px-4 py-4">
            {error ? <p className="mb-3 text-sm text-red-300">{error}</p> : null}
            {shell ? (
              <div className="mb-4">
                <div className="mb-1 flex items-center justify-between">
                  <Label className="text-zinc-400">Shell</Label>
                  <Button
                    size="xs"
                    variant="secondary"
                    className="border border-zinc-600 bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
                    onClick={() => void copyShell()}
                  >
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
                <pre className="overflow-x-auto rounded-md bg-zinc-900 p-3 font-mono text-xs text-lime-300">
                  {shell}
                </pre>
              </div>
            ) : null}
            {liveText ? (
              <div className="mb-4">
                <Label className="text-zinc-400">Live output</Label>
                <pre className="mt-1 whitespace-pre-wrap rounded-md bg-zinc-900 p-3 font-mono text-xs text-zinc-100">
                  {liveText}
                </pre>
              </div>
            ) : null}
            {preview?.request ? <Inspector preview={preview} /> : null}
            {!preview && !liveText && !shell ? (
              <p className="text-sm text-zinc-500">
                Pick a command, fill the form, and click Dry-run. No key required.
              </p>
            ) : null}
          </ScrollArea>
        </section>
      </div>

      <footer className="grid border-t lg:grid-cols-2">
        <div className="border-b p-4 lg:border-r lg:border-b-0">
          <h3 className="mb-2 text-sm font-medium">History</h3>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Dry-runs land here with copy-paste shell lines.</p>
          ) : (
            <ul className="flex max-h-40 flex-col gap-2 overflow-auto">
              {history.map((entry) => (
                <li key={entry.id} className="rounded-md border p-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="font-mono">{pathKey(entry.path)}</span>
                    <span>{entry.mode}</span>
                  </div>
                  <pre className="mt-1 overflow-x-auto font-mono text-[11px]">{entry.shell}</pre>
                  <Button
                    size="xs"
                    variant="ghost"
                    className="mt-1"
                    onClick={() => void navigator.clipboard.writeText(entry.shell)}
                  >
                    Copy line
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="p-4">
          <h3 className="mb-2 text-sm font-medium">Image gallery</h3>
          {gallery.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Live <span className="font-mono">image</span> files appear here when a key is set. Dry-run never writes files.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {gallery.map((item) => (
                <a key={item.name} href={item.url} className="block overflow-hidden rounded-md border">
                  <img src={item.url} alt={item.name} className="h-24 w-full object-cover" />
                  <p className="truncate px-1 py-0.5 font-mono text-[10px]">{item.name}</p>
                </a>
              ))}
            </div>
          )}
        </div>
      </footer>
    </div>
  )
}

function FieldControl({
  field,
  value,
  onChange,
}: {
  field: FormField
  value: unknown
  onChange: (id: string, value: unknown) => void
}) {
  const label = field.flag ?? field.label
  if (field.type === "boolean") {
    return (
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor={field.id}>{label}</Label>
          {field.description ? (
            <p className="max-w-prose text-xs text-muted-foreground line-clamp-2">{field.description}</p>
          ) : null}
        </div>
        <Switch
          id={field.id}
          checked={Boolean(value)}
          onCheckedChange={(checked) => onChange(field.id, checked)}
        />
      </div>
    )
  }
  if (field.type === "enum" && field.options?.length) {
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={field.id}>{label}</Label>
        <select
          id={field.id}
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
          value={String(value ?? "")}
          onChange={(e) => onChange(field.id, e.target.value)}
        >
          <option value="">(default)</option>
          {field.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
    )
  }
  if (field.type === "json" || field.positional || field.name === "system" || field.name === "body") {
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={field.id}>{label}</Label>
        <Textarea
          id={field.id}
          rows={field.positional ? 4 : 3}
          value={String(value ?? "")}
          onChange={(e) => onChange(field.id, e.target.value)}
          placeholder={field.description?.slice(0, 80)}
        />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={field.id}>{label}</Label>
      <Input
        id={field.id}
        type={field.type === "number" ? "number" : "text"}
        value={String(value ?? "")}
        onChange={(e) =>
          onChange(field.id, field.type === "number" ? Number(e.target.value) : e.target.value)
        }
      />
    </div>
  )
}

function Inspector({ preview }: { preview: DryRunPreview }) {
  const request = preview.request
  if (!request) return null
  const headers = Object.entries(request.headers).sort(([a], [b]) => a.localeCompare(b))
  const body =
    typeof request.body === "string" ? request.body : JSON.stringify(request.body, null, 2)
  return (
    <div className="flex flex-col gap-4 font-mono text-xs">
      <div>
        <p className="text-[10px] tracking-wider text-zinc-500 uppercase">Request</p>
        <p className="text-sm text-cyan-300">
          {request.method} {request.url}
        </p>
      </div>
      <Separator className="bg-zinc-800" />
      <div>
        <p className="mb-1 text-[10px] tracking-wider text-zinc-500 uppercase">Headers</p>
        <div className="rounded-md bg-zinc-900 p-3">
          {headers.map(([key, values]) => (
            <p key={key}>
              <span className="text-zinc-400">{key}:</span>{" "}
              <span className={values.join() === "[REDACTED]" ? "text-amber-300" : "text-zinc-100"}>
                {values.join(", ")}
              </span>
            </p>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-[10px] tracking-wider text-zinc-500 uppercase">JSON body</p>
        <pre className="overflow-x-auto rounded-md bg-zinc-900 p-3 text-zinc-100">{body}</pre>
      </div>
    </div>
  )
}
