export async function probeAudioDuration(filePath: string): Promise<number> {
  const proc = Bun.spawn(
    [
      "ffprobe",
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      filePath,
    ],
    { stdout: "pipe", stderr: "pipe" },
  )
  const [stdout, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    proc.exited,
  ])
  if (exitCode === 0) {
    const value = Number.parseFloat(stdout.trim())
    if (Number.isFinite(value) && value > 0) return value
  }
  return wavDurationFallback(filePath)
}

async function wavDurationFallback(filePath: string): Promise<number> {
  const bytes = await Bun.file(filePath).arrayBuffer()
  const view = new DataView(bytes)
  if (bytes.byteLength < 44) return 0
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))
  if (riff !== "RIFF") return 0
  const sampleRate = view.getUint32(24, true)
  const byteRate = view.getUint32(28, true)
  if (!sampleRate || !byteRate) return 0
  const dataSize = bytes.byteLength - 44
  return dataSize / byteRate
}
