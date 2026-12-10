import type { DiffFile } from "../types.ts"

export function parseUnifiedDiff(raw: string): DiffFile[] {
  if (!raw.trim()) return []

  const files: DiffFile[] = []
  let current: DiffFile | null = null
  let oldLine = 0
  let newLine = 0

  for (const line of raw.split("\n")) {
    if (line.startsWith("diff --git ")) {
      current = { path: "", lines: [] }
      files.push(current)
      continue
    }
    if (!current) continue

    if (line.startsWith("+++ b/")) {
      current.path = line.slice(6)
      current.lines.push({ type: "meta", text: line })
      continue
    }
    if (
      line.startsWith("--- ") ||
      line.startsWith("index ") ||
      line.startsWith("new file") ||
      line.startsWith("+++ ")
    ) {
      current.lines.push({ type: "meta", text: line })
      continue
    }

    if (line.startsWith("@@")) {
      const match = /@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
      oldLine = match ? Number(match[1]) : 0
      newLine = match ? Number(match[2]) : 0
      current.lines.push({ type: "hunk", text: line })
      continue
    }

    if (line.startsWith("+")) {
      current.lines.push({
        type: "add",
        text: line.slice(1),
        newLine,
      })
      newLine += 1
      continue
    }
    if (line.startsWith("-")) {
      current.lines.push({
        type: "del",
        text: line.slice(1),
        oldLine,
      })
      oldLine += 1
      continue
    }
    if (line.startsWith("\\")) {
      current.lines.push({ type: "meta", text: line })
      continue
    }

    const text = line.startsWith(" ") ? line.slice(1) : line
    current.lines.push({
      type: "ctx",
      text,
      oldLine,
      newLine,
    })
    oldLine += 1
    newLine += 1
  }

  return files.filter((file) => file.path)
}
