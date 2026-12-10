import type { HistoryEntry } from "./types"

const KEY = "gemini-api-cockpit.history"
const LIMIT = 40

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as HistoryEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  localStorage.setItem(KEY, JSON.stringify(entries.slice(0, LIMIT)))
}

export function pushHistory(
  entries: HistoryEntry[],
  next: Omit<HistoryEntry, "id" | "at">,
): HistoryEntry[] {
  const entry: HistoryEntry = {
    ...next,
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
  }
  const merged = [entry, ...entries].slice(0, LIMIT)
  saveHistory(merged)
  return merged
}
