import type { Quote, Source } from "./types"

function quotes(sourceId: string, rows: Array<[string, string]>): Quote[] {
  return rows.map(([id, text]) => ({ id, sourceId, text }))
}

/**
 * Bundled demo corpus. Texts are original fixtures for this lab, not excerpts
 * from real papers or press releases.
 */
export const CORPUS: Source[] = [
  {
    id: "nel-brief",
    title: "National Energy Lab briefing: 20 MWh sulfide pouch pilot (demo)",
    url: "https://demo.local/corpus/nel-2026-17",
    published: "2026-03-12",
    kind: "briefing",
    body: `NEL-2026-17 (demo). The Ridgeway building commissioned a 20 MWh annual sulfide pouch pilot in February 2026. Line yield on 50 Ah cells sat at 61 percent after 14 weeks. The briefing states the line is a process-learning tool, not a committed automotive supply contract. First customer packs are listed as "engineering samples, 2027."`,
    quotes: quotes("nel-brief", [
      [
        "nel-q1",
        "The Ridgeway building commissioned a 20 MWh annual sulfide pouch pilot in February 2026.",
      ],
      [
        "nel-q2",
        "Line yield on 50 Ah cells sat at 61 percent after 14 weeks.",
      ],
      [
        "nel-q3",
        'First customer packs are listed as "engineering samples, 2027."',
      ],
    ]),
  },
  {
    id: "harbor-call",
    title: "Harbor Auto Q2 2026 earnings call excerpt (demo)",
    url: "https://demo.local/corpus/harbor-q2-2026",
    published: "2026-07-22",
    kind: "transcript",
    body: `Harbor Auto CFO (demo transcript): "We still date a solid-state pack to calendar 2028 for a low-volume halo model. We will not displace the LFP volume architecture before 2030. Our cell partner has not locked a sulfide electrolyte spec." Analyst follow-up: capex for a dedicated pack line is not in the 2026–2027 budget.`,
    quotes: quotes("harbor-call", [
      [
        "harbor-q1",
        "We still date a solid-state pack to calendar 2028 for a low-volume halo model.",
      ],
      [
        "harbor-q2",
        "We will not displace the LFP volume architecture before 2030.",
      ],
      [
        "harbor-q3",
        "Our cell partner has not locked a sulfide electrolyte spec.",
      ],
    ]),
  },
  {
    id: "jes-paper",
    title: "Journal of Storage Materials: 50 Ah sulfide cells at 25 °C (demo abstract)",
    url: "https://demo.local/corpus/jes-50ah",
    published: "2026-01-08",
    kind: "paper",
    body: `Demo abstract. Fifty-amp-hour sulfide pouch cells cycled at 25 °C and 0.33 C retained 82 percent of discharge capacity at cycle 620. Gravimetric energy of the tested stack was 280 Wh/kg at beginning of life, falling to 248 Wh/kg at cycle 400. Two of twelve cells developed a soft short after a 2C charge. Authors note the stack is not automotive-qualified.`,
    quotes: quotes("jes-paper", [
      [
        "jes-q1",
        "Fifty-amp-hour sulfide pouch cells cycled at 25 °C and 0.33 C retained 82 percent of discharge capacity at cycle 620.",
      ],
      [
        "jes-q2",
        "Gravimetric energy of the tested stack was 280 Wh/kg at beginning of life, falling to 248 Wh/kg at cycle 400.",
      ],
      [
        "jes-q3",
        "Two of twelve cells developed a soft short after a 2C charge.",
      ],
    ]),
  },
  {
    id: "northcell-memo",
    title: "Northcell Labs internal memo: 1000-cycle all-solid stack (demo)",
    url: "https://demo.local/corpus/northcell-1000",
    published: "2026-05-02",
    kind: "memo",
    body: `Northcell Labs (demo memo). A 5 Ah all-solid sulfide stack reached 1008 cycles at 0.2 C before hitting 80 percent capacity. The memo quotes a beginning-of-life energy of 420 Wh/kg at the cell level, excluding pack overhead. Scale-up notes warn that the 420 Wh/kg figure used a 30 µm lithium foil that the 50 Ah line cannot run.`,
    quotes: quotes("northcell-memo", [
      [
        "northcell-q1",
        "A 5 Ah all-solid sulfide stack reached 1008 cycles at 0.2 C before hitting 80 percent capacity.",
      ],
      [
        "northcell-q2",
        "The memo quotes a beginning-of-life energy of 420 Wh/kg at the cell level, excluding pack overhead.",
      ],
      [
        "northcell-q3",
        "Scale-up notes warn that the 420 Wh/kg figure used a 30 µm lithium foil that the 50 Ah line cannot run.",
      ],
    ]),
  },
  {
    id: "westport-safety",
    title: "Westport Safety Board lab note: nail penetration of 5 Ah cells (demo)",
    url: "https://demo.local/corpus/westport-nail",
    published: "2026-04-18",
    kind: "safety",
    body: `Westport lab note (demo). Nail penetration on five 5 Ah sulfide cells produced surface temperatures of 41–67 °C. No thermal runaway was recorded. One cell vented a sulfur-smelling gas and lost 18 percent of open-circuit voltage within ten minutes. The note cautions that 50 Ah format data is not in the docket.`,
    quotes: quotes("westport-safety", [
      [
        "westport-q1",
        "Nail penetration on five 5 Ah sulfide cells produced surface temperatures of 41–67 °C.",
      ],
      [
        "westport-q2",
        "No thermal runaway was recorded.",
      ],
      [
        "westport-q3",
        "The note cautions that 50 Ah format data is not in the docket.",
      ],
    ]),
  },
  {
    id: "dendrite-memo",
    title: "Ridgeway process memo: dendrite short during formation (demo)",
    url: "https://demo.local/corpus/ridgeway-dendrite",
    published: "2026-06-09",
    kind: "memo",
    body: `Ridgeway process memo (demo). During week 11 of the 20 MWh pilot, 7 percent of formation lots failed for an internal dendrite short. Failure analysis found voids at the LPSCl / lithium interface after a 45 °C dry-room excursion. The memo recommends a slower first-charge protocol and does not claim the defect is closed.`,
    quotes: quotes("dendrite-memo", [
      [
        "dendrite-q1",
        "During week 11 of the 20 MWh pilot, 7 percent of formation lots failed for an internal dendrite short.",
      ],
      [
        "dendrite-q2",
        "Failure analysis found voids at the LPSCl / lithium interface after a 45 °C dry-room excursion.",
      ],
    ]),
  },
  {
    id: "supply-memo",
    title: "Ridgeway materials memo: germanium in LPSCl electrolyte (demo)",
    url: "https://demo.local/corpus/lpscl-ge",
    published: "2026-02-27",
    kind: "memo",
    body: `Materials memo (demo). LPSCl electrolyte in the 50 Ah recipe uses 42 kg germanium per MWh of cells. Purchasing lists 2026 germanium offtake as 11 tonnes against a 28-tonne full-line need. A germanium-lean recipe dropped ionic conductivity from 3.1 to 0.9 mS/cm and is not in the production traveler.`,
    quotes: quotes("supply-memo", [
      [
        "supply-q1",
        "LPSCl electrolyte in the 50 Ah recipe uses 42 kg germanium per MWh of cells.",
      ],
      [
        "supply-q2",
        "Purchasing lists 2026 germanium offtake as 11 tonnes against a 28-tonne full-line need.",
      ],
      [
        "supply-q3",
        "A germanium-lean recipe dropped ionic conductivity from 3.1 to 0.9 mS/cm and is not in the production traveler.",
      ],
    ]),
  },
  {
    id: "minerals-note",
    title: "Policy note: critical minerals outlook versus sodium-ion (demo)",
    url: "https://demo.local/corpus/minerals-2026",
    published: "2026-08-14",
    kind: "policy",
    body: `Policy note (demo). Sodium-ion grid modules in the 2026 procurement basket cleared at $64/kWh installed, versus a modeled $188/kWh for sulfide EV packs at 10 GWh scale. The note does not treat sodium-ion as an EV substitute. It flags germanium and lithium foil as the two solid-state bottlenecks that LFP does not share.`,
    quotes: quotes("minerals-note", [
      [
        "minerals-q1",
        "Sodium-ion grid modules in the 2026 procurement basket cleared at $64/kWh installed, versus a modeled $188/kWh for sulfide EV packs at 10 GWh scale.",
      ],
      [
        "minerals-q2",
        "It flags germanium and lithium foil as the two solid-state bottlenecks that LFP does not share.",
      ],
    ]),
  },
]

export const SAMPLE_QUESTION =
  "How close is commercial solid-state battery deployment for EVs?"

export function sourceById(id: string): Source | undefined {
  return CORPUS.find((source) => source.id === id)
}

export function quoteById(id: string): Quote | undefined {
  for (const source of CORPUS) {
    const quote = source.quotes.find((item) => item.id === id)
    if (quote) return quote
  }
  return undefined
}
