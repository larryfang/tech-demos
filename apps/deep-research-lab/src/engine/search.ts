import { CORPUS } from "./corpus"
import type { SearchHit, Source } from "./types"

const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "what",
  "which",
  "have",
  "has",
  "are",
  "was",
  "were",
  "into",
  "versus",
  "than",
  "not",
])

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .filter((token) => token.length > 2 && !STOP.has(token))
}

export function searchCorpus(
  query: string,
  sources: Source[] = CORPUS,
  limit = 2,
): SearchHit[] {
  const terms = tokenize(query)
  if (terms.length === 0) return []

  const scored: SearchHit[] = []
  for (const source of sources) {
    const hay = `${source.title} ${source.body}`.toLowerCase()
    let score = 0
    for (const term of terms) {
      if (hay.includes(term)) score += 1
    }
    if (score === 0) continue
    const snippet = snippetAround(source.body, terms[0] ?? "")
    scored.push({ source, score, snippet })
  }

  scored.sort((a, b) => b.score - a.score || a.source.id.localeCompare(b.source.id))
  return scored.slice(0, limit)
}

export function bestQuote(source: Source, query: string) {
  const terms = tokenize(query)
  let winner = source.quotes[0]
  let best = -1
  for (const quote of source.quotes) {
    const hay = quote.text.toLowerCase()
    const score = terms.reduce((n, term) => n + (hay.includes(term) ? 1 : 0), 0)
    if (score > best) {
      best = score
      winner = quote
    }
  }
  return winner
}

function snippetAround(body: string, term: string): string {
  const lower = body.toLowerCase()
  const at = term ? lower.indexOf(term) : 0
  const start = Math.max(0, at - 40)
  const slice = body.slice(start, start + 140).trim()
  return start > 0 ? `…${slice}` : slice
}
