import type { DiffOp, WerResult } from "./types"

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}']+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

export function wordErrorRate(reference: string, hypothesis: string): WerResult {
  const ref = tokenize(reference)
  const hyp = tokenize(hypothesis)

  if (ref.length === 0) {
    const ops: DiffOp[] = hyp.map((word) => ({ type: "ins", hyp: word }))
    return {
      wer: hyp.length === 0 ? 0 : 1,
      n: 0,
      substitutions: 0,
      deletions: 0,
      insertions: hyp.length,
      ops,
    }
  }

  const rows = ref.length + 1
  const cols = hyp.length + 1
  const dist = Array.from({ length: rows }, () => Array<number>(cols).fill(0))
  const back = Array.from({ length: rows }, () => Array<"eq" | "sub" | "del" | "ins">(cols).fill("eq"))

  for (let i = 1; i < rows; i++) {
    dist[i][0] = i
    back[i][0] = "del"
  }
  for (let j = 1; j < cols; j++) {
    dist[0][j] = j
    back[0][j] = "ins"
  }

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      if (ref[i - 1] === hyp[j - 1]) {
        dist[i][j] = dist[i - 1][j - 1]
        back[i][j] = "eq"
        continue
      }
      const sub = dist[i - 1][j - 1] + 1
      const del = dist[i - 1][j] + 1
      const ins = dist[i][j - 1] + 1
      const best = Math.min(sub, del, ins)
      dist[i][j] = best
      if (best === sub) back[i][j] = "sub"
      else if (best === del) back[i][j] = "del"
      else back[i][j] = "ins"
    }
  }

  const ops: DiffOp[] = []
  let i = ref.length
  let j = hyp.length
  let substitutions = 0
  let deletions = 0
  let insertions = 0

  while (i > 0 || j > 0) {
    const move = back[i][j]
    if (i > 0 && j > 0 && move === "eq") {
      ops.push({ type: "equal", ref: ref[i - 1], hyp: hyp[j - 1] })
      i -= 1
      j -= 1
    } else if (i > 0 && j > 0 && move === "sub") {
      ops.push({ type: "sub", ref: ref[i - 1], hyp: hyp[j - 1] })
      substitutions += 1
      i -= 1
      j -= 1
    } else if (i > 0 && (j === 0 || move === "del")) {
      ops.push({ type: "del", ref: ref[i - 1] })
      deletions += 1
      i -= 1
    } else {
      ops.push({ type: "ins", hyp: hyp[j - 1] })
      insertions += 1
      j -= 1
    }
  }

  ops.reverse()
  return {
    wer: (substitutions + deletions + insertions) / ref.length,
    n: ref.length,
    substitutions,
    deletions,
    insertions,
    ops,
  }
}
