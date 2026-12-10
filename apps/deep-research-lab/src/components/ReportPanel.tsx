import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Quote, Report } from "@/engine/types"
import { quoteIndex } from "@/engine/citations"

export function ReportPanel({
  report,
  quotes,
}: {
  report: Report
  quotes: Quote[]
}) {
  const byId = useMemo(() => quoteIndex(quotes), [quotes])
  const [active, setActive] = useState<string | null>(null)
  const activeQuote = active ? byId.get(active) : undefined

  return (
    <Card data-report="final">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Cited report</CardTitle>
          <Badge variant="outline">{report.sections.reduce((n, s) => n + s.claims.length, 0)} claims</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-4">
        <section>
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
            Top line
          </p>
          <p className="mt-2 text-base leading-7" data-topline="1">
            {report.topLine[0]}
          </p>
          <p className="mt-1 text-base leading-7" data-topline="2">
            {report.topLine[1]}
          </p>
        </section>

        {report.sections.map((section) => (
          <section key={section.heading}>
            <h3 className="font-heading text-sm font-medium">{section.heading}</h3>
            <ul className="mt-2 space-y-2">
              {section.claims.map((claim) => (
                <li key={claim.id} className="text-sm leading-6">
                  <span>{claim.text} </span>
                  <button
                    type="button"
                    className="font-mono text-xs text-primary underline-offset-2 hover:underline"
                    onClick={() => setActive(claim.quoteId)}
                    data-cite={claim.quoteId}
                  >
                    [{claim.quoteId}]
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section data-unresolved="true">
          <h3 className="font-heading text-sm font-medium">Unresolved</h3>
          {report.unresolved.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No open conflicts in this run.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {report.unresolved.map((item) => (
                <li key={`${item.reason}-${item.text}`} className="text-sm leading-6">
                  <Badge variant="outline" className="mr-2 align-middle">
                    {item.reason}
                  </Badge>
                  {item.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        {activeQuote ? (
          <section className="rounded-lg bg-muted/70 p-3" data-active-quote={activeQuote.id}>
            <p className="font-mono text-[11px] text-muted-foreground">
              Supporting quote · {activeQuote.id}
            </p>
            <p className="mt-1 text-sm italic leading-6">“{activeQuote.text}”</p>
          </section>
        ) : (
          <p className="text-xs text-muted-foreground">
            Click a citation marker to pin the supporting quote.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
