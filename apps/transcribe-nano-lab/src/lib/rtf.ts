/** Real-time factor as audio duration / processing time. Higher is faster than real time. */
export function realTimeFactor(durationSec: number, processingMs: number): number {
  if (!Number.isFinite(durationSec) || durationSec < 0) {
    throw new Error("durationSec must be a finite number ≥ 0")
  }
  if (!Number.isFinite(processingMs) || processingMs < 0) {
    throw new Error("processingMs must be a finite number ≥ 0")
  }
  if (processingMs === 0) {
    return durationSec === 0 ? 0 : Number.POSITIVE_INFINITY
  }
  return durationSec / (processingMs / 1000)
}

export function formatRtf(rtf: number): string {
  if (!Number.isFinite(rtf)) return "∞×"
  if (rtf >= 100) return `${rtf.toFixed(0)}×`
  if (rtf >= 10) return `${rtf.toFixed(1)}×`
  return `${rtf.toFixed(2)}×`
}

export function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export function formatWer(wer: number): string {
  return `${(wer * 100).toFixed(1)}%`
}
