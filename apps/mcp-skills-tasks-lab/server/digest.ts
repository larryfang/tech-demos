import { createHash } from "node:crypto"

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

/** SEP-2640 digest: `sha256:` + 64 lowercase hex characters. */
export function skillDigest(bytes: Uint8Array): string {
  return `sha256:${sha256Hex(bytes)}`
}

export function encodeUtf8(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

/** Flip a payload byte in place so size stays the same and the digest does not. */
export function tamperBytes(bytes: Uint8Array): Uint8Array {
  if (bytes.byteLength === 0) return encodeUtf8("x")
  const out = new Uint8Array(bytes)
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i] === 10 || out[i] === 13) continue
    out[i] = out[i] === 88 ? 89 : 88
    return out
  }
  out[0] = out[0] === 88 ? 89 : 88
  return out
}

export type VerifyReason = "ok" | "size" | "digest"

export type VerifyResult =
  | {
      ok: true
      reason: "ok"
      digest: string
      size: number
    }
  | {
      ok: false
      reason: Exclude<VerifyReason, "ok">
      digest: string
      publishedDigest: string
      size: number
      publishedSize: number
    }

export function verifyAgainstEntry(
  published: { digest: string; size: number },
  bytes: Uint8Array,
): VerifyResult {
  const size = bytes.byteLength
  const digest = skillDigest(bytes)
  if (size !== published.size) {
    return {
      ok: false,
      reason: "size",
      digest,
      publishedDigest: published.digest,
      size,
      publishedSize: published.size,
    }
  }
  if (digest !== published.digest) {
    return {
      ok: false,
      reason: "digest",
      digest,
      publishedDigest: published.digest,
      size,
      publishedSize: published.size,
    }
  }
  return { ok: true, reason: "ok", digest, size }
}
