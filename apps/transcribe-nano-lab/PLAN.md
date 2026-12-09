# Transcribe Nano Lab — PLAN

## Goal
A local single-user lab to drop or record a short call/voicemail clip, transcribe it, and score speed (RTFx) plus optional WER — framed as a Sinch Voice post-call eval, defaulting to bundled fixtures so it works with no GPU, binary, or key.

## Stack
- Scaffold: `bunx create-vite` (react-ts), Bun runtime + `Bun.serve` API
- UI: Tailwind v4 + shadcn/ui (badge, button, card, input, label, select, textarea)
- Engines: pluggable adapters — `cohere-metal` (optional local binary), `cohere-api` (hosted Transcribe 2.0 Nano when `COHERE_API_KEY` is set), `fixture` (always on)

## Tasks
1. Open the lab with no binary/key → pick a bundled clip → timestamped transcript, processing time, and RTFx (duration / processing time).
2. Drop a wav/mp3/m4a or record from the mic → same transcribe path (fixture only for bundled clips).
3. Paste a reference transcript → WER score plus a word-level diff.
4. Switch engines → unavailable ones (Metal on Linux; API without a key) show disabled with a reason.
5. `bun test` covers WER, RTFx, adapter selection/fallback, and fixture output.

## Decisions & risks
- Verified 2026-12-09: `CohereLabs/cohere-transcribe-2.0-nano` is Apache 2.0 on Hugging Face; hosted fallback is Cohere `POST /v2/audio/transcriptions` with `model=cohere-transcribe-2.0-nano` (simplest reliable option vs a 450M CPU transformers runtime).
- `cohere-metal` is invoked as an optional external binary (`PATH` or `COHERE_METAL_BIN`); its Swift/Metal source is not copied.
- Fixture-first: 3 TTS-generated fake voicemails (no real people, no PII) plus precomputed transcripts. Default engine is `fixture`.
- `bunfig.toml` with `minimumReleaseAge = 259200` before any install. Never commit keys.
- Out of scope: auth, multi-user, diarization, live streaming, persistence beyond localStorage.
