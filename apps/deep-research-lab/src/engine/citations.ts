import type { Claim, Quote, Report } from "./types"

export function quoteIndex(quotes: Iterable<Quote>): Map<string, Quote> {
  const map = new Map<string, Quote>()
  for (const quote of quotes) map.set(quote.id, quote)
  return map
}

export function uncitedClaims(report: Report, quotes: Iterable<Quote>): Claim[] {
  const ids = quoteIndex(quotes)
  const missing: Claim[] = []
  for (const section of report.sections) {
    for (const claim of section.claims) {
      if (!claim.quoteId || !ids.has(claim.quoteId)) missing.push(claim)
    }
  }
  return missing
}

export function allClaimsCited(report: Report, quotes: Iterable<Quote>): boolean {
  return uncitedClaims(report, quotes).length === 0
}

/** Drop any claim that does not point at a collected quote. */
export function dropUncitedClaims(report: Report, quotes: Iterable<Quote>): Report {
  const ids = quoteIndex(quotes)
  return {
    ...report,
    sections: report.sections
      .map((section) => ({
        ...section,
        claims: section.claims.filter((claim) => Boolean(claim.quoteId) && ids.has(claim.quoteId)),
      }))
      .filter((section) => section.claims.length > 0),
  }
}

export function collectedQuotes(reportQuotes: Quote[][]): Quote[] {
  const seen = new Set<string>()
  const out: Quote[] = []
  for (const group of reportQuotes) {
    for (const quote of group) {
      if (seen.has(quote.id)) continue
      seen.add(quote.id)
      out.push(quote)
    }
  }
  return out
}
