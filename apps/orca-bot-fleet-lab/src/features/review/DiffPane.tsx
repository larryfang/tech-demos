import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import type { DiffFile, LineComment } from "@/types"

type Props = {
  files: DiffFile[]
  comments: LineComment[]
  onComment: (path: string, line: number, body: string) => Promise<void>
  disabled?: boolean
}

export function DiffPane({ files, comments, onComment, disabled }: Props) {
  const [draft, setDraft] = useState<{ path: string; line: number } | null>(
    null,
  )
  const [body, setBody] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!draft || !body.trim()) return
    setBusy(true)
    try {
      await onComment(draft.path, draft.line, body.trim())
      setBody("")
      setDraft(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card size="sm" className="min-h-64" data-testid="diff">
      <CardHeader className="border-b">
        <CardTitle>Diff review</CardTitle>
        <p className="text-xs text-muted-foreground">
          Click a new line number to leave a note. Stored locally.
        </p>
      </CardHeader>
      <CardContent className="pt-3">
        <ScrollArea className="h-80">
          {files.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No diff yet — wait for the stub agent to write the patch.
            </p>
          ) : (
            <div className="space-y-4">
              {files.map((file) => (
                <section key={file.path}>
                  <h3 className="mb-1 font-mono text-xs font-medium">
                    {file.path}
                  </h3>
                  <div className="overflow-x-auto rounded-md border bg-background/60">
                    {file.lines.map((line, index) => {
                      const commentable =
                        line.type === "add" && typeof line.newLine === "number"
                      const lineComments =
                        commentable && line.newLine
                          ? comments.filter(
                              (c) =>
                                c.path === file.path && c.line === line.newLine,
                            )
                          : []
                      return (
                        <div key={`${file.path}-${index}`}>
                          <button
                            type="button"
                            disabled={!commentable || disabled}
                            onClick={() => {
                              if (line.newLine) {
                                setDraft({
                                  path: file.path,
                                  line: line.newLine,
                                })
                              }
                            }}
                            className={cn(
                              "grid w-full grid-cols-[2.5rem_1.6rem_1fr] gap-1 px-2 py-0.5 text-left font-mono text-[11px] leading-5",
                              line.type === "add" && "bg-emerald-500/10",
                              line.type === "del" && "bg-destructive/10",
                              line.type === "hunk" &&
                                "bg-muted text-muted-foreground",
                              line.type === "meta" && "text-muted-foreground",
                              commentable && "hover:bg-emerald-500/20",
                            )}
                          >
                            <span className="text-muted-foreground tabular-nums">
                              {line.newLine ?? ""}
                            </span>
                            <span>
                              {line.type === "add"
                                ? "+"
                                : line.type === "del"
                                  ? "-"
                                  : " "}
                            </span>
                            <span className="whitespace-pre-wrap">
                              {line.text}
                            </span>
                          </button>
                          {lineComments.map((comment) => (
                            <p
                              key={comment.id}
                              className="border-l-2 border-foreground/40 bg-muted/40 px-3 py-1 text-xs"
                              data-testid="diff-comment"
                            >
                              {comment.body}
                            </p>
                          ))}
                          {draft &&
                          draft.path === file.path &&
                          draft.line === line.newLine ? (
                            <form
                              className="flex gap-2 p-2"
                              onSubmit={(event) => {
                                event.preventDefault()
                                void submit()
                              }}
                            >
                              <Input
                                autoFocus
                                value={body}
                                placeholder={`Note on ${file.path}:${draft.line}`}
                                onChange={(event) => setBody(event.target.value)}
                                data-testid="comment-input"
                              />
                              <Button
                                type="submit"
                                size="sm"
                                disabled={busy || !body.trim()}
                                data-testid="comment-save"
                              >
                                Save
                              </Button>
                            </form>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
