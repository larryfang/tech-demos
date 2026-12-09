import { describe, expect, test } from "bun:test"
import { allClaimsCited, dropUncitedClaims, uncitedClaims } from "./citations"
import type { Quote, Report } from "./types"

const quotes: Quote[] = [
  { id: "q1", sourceId: "s1", text: "Primary quote one." },
  { id: "q2", sourceId: "s2", text: "Primary quote two." },
]

const report: Report = {
  topLine: ["Sentence one.", "Sentence two."],
  sections: [
    {
      heading: "Evidence",
      claims: [
        { id: "c1", text: "Claim one.", quoteId: "q1", sourceId: "s1" },
        { id: "c2", text: "Claim two.", quoteId: "q2", sourceId: "s2" },
      ],
    },
  ],
  unresolved: [],
}

describe("citation linking", () => {
  test("allClaimsCited is true when every claim points at a quote", () => {
    expect(allClaimsCited(report, quotes)).toBe(true)
    expect(uncitedClaims(report, quotes)).toEqual([])
  })

  test("flags claims whose quote id is missing from the kept set", () => {
    const broken: Report = {
      ...report,
      sections: [
        {
          heading: "Evidence",
          claims: [
            { id: "c1", text: "Claim one.", quoteId: "q1", sourceId: "s1" },
            { id: "c-bad", text: "Invented.", quoteId: "nope", sourceId: "s1" },
          ],
        },
      ],
    }
    const missing = uncitedClaims(broken, quotes)
    expect(missing.map((claim) => claim.id)).toEqual(["c-bad"])
    expect(allClaimsCited(broken, quotes)).toBe(false)
  })

  test("dropUncitedClaims removes ungrounded claims", () => {
    const broken: Report = {
      ...report,
      sections: [
        {
          heading: "Kept",
          claims: [{ id: "c1", text: "Claim one.", quoteId: "q1", sourceId: "s1" }],
        },
        {
          heading: "Gone",
          claims: [{ id: "c-bad", text: "Invented.", quoteId: "nope", sourceId: "s9" }],
        },
      ],
    }
    const cleaned = dropUncitedClaims(broken, quotes)
    expect(cleaned.sections).toHaveLength(1)
    expect(cleaned.sections[0]?.claims).toHaveLength(1)
    expect(allClaimsCited(cleaned, quotes)).toBe(true)
  })
})
