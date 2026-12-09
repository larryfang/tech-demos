# Transcribe Nano Lab

Single-user lab for **fast call / voicemail transcription**, framed as a [Sinch Voice](https://www.sinch.com/products/voice/) post-call eval.

Inspired by [Cohere Transcribe 2.0 Nano](https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano) and the unofficial MIT Metal port [cohere-metal](https://github.com/BradleyFarquharson/cohere-metal) ([bookmark](https://x.com/Neuralithic/status/2130133357598065100)). This app does **not** copy that Swift/Metal source; it can optionally shell out to a local `cohere-metal` binary.

The default demo is **fixture-first**: three TTS-generated fake voicemails (no real people, no PII) plus precomputed transcripts. It fully works with **no binary, no GPU, and no API key**.

## Verified model (2026-12-09)

| Source | Finding |
| --- | --- |
| [Hugging Face `CohereLabs/cohere-transcribe-2.0-nano`](https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano) | 450M open-weight ASR, **Apache 2.0** |
| [Cohere Transcribe docs](https://docs.cohere.com/docs/transcribe) | Hosted Audio Transcriptions API, model id `cohere-transcribe-2.0-nano` |
| [Audio Transcription quickstart](https://docs.cohere.com/docs/audio-transcription-quickstart) | `POST https://api.cohere.com/v2/audio/transcriptions` with `verbose_json` word timestamps |

CPU `transformers` can run the same weights, but a 450M local runtime is heavier than this demo needs. The hosted Cohere API is the fallback we actually wire.

## Run

```sh
cd apps/transcribe-nano-lab
bun install
bun run dev
```

Open http://127.0.0.1:5173. Pick a bundled clip → **Transcribe** → timestamped transcript, processing time, and **RTFx** (audio duration / processing time). Paste the sample reference → **WER** and a word diff.

```sh
bun test
bun run build
```

## Engines

| Engine | When it is ready | What it does |
| --- | --- | --- |
| **fixture** | Always | Returns bundled transcripts for the three sample clips (and matching uploads by filename / SHA-256). |
| **cohere-api** | `COHERE_API_KEY` or `CO_API_KEY` is set | Hosted `cohere-transcribe-2.0-nano` via Cohere `POST /v2/audio/transcriptions`. |
| **cohere-metal** | macOS Apple Silicon **and** a `cohere-metal` binary on `PATH` or `COHERE_METAL_BIN` | Shells out: `cohere-metal transcribe --timestamps <file>`. |

Unavailable engines stay in the selector with a reason (on Linux, Metal shows as disabled because it requires `darwin/arm64`).

Copy `.env.example` to `.env` locally if you want the hosted engine. **Never commit keys.**

### Apple Silicon · cohere-metal

On a Mac with Apple Silicon (macOS 26+, Xcode 26+):

```sh
git clone https://github.com/BradleyFarquharson/cohere-metal && cd cohere-metal
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt
.venv/bin/python tools/export.py
swift build -c release
export COHERE_METAL_BIN="$PWD/.build/release/cohere-metal"
# or: cp .build/release/cohere-metal /usr/local/bin/
```

Then restart this lab. The engine card should switch from Disabled to Ready. See the [upstream README](https://github.com/BradleyFarquharson/cohere-metal) for Neural Engine export and `--verbatim` / `--timing`.

### Hosted Cohere API

```sh
export COHERE_API_KEY=your_trial_or_production_key
```

The server sends `model=cohere-transcribe-2.0-nano`, `language=auto`, `response_format=verbose_json`, and word timestamps. The browser never sees the key.

## Samples

All clips are espeak-ng TTS, 16 kHz mono WAV:

1. **Missed callback** — fake Northwind voicemail about a Sinch Voice demo  
2. **Hold queue** — fake Acme Support IVR (fixture substitutes *agent* for *specialist* so WER is visible)  
3. **Appointment confirm** — fake River Clinic reminder (fixture spells 1/2 as one/two)

The fixture engine only covers these bundled clips. Mic recordings and arbitrary uploads need **cohere-api** or **cohere-metal**.

## Out of scope

Auth, multi-user, diarization, live streaming transcription, persistence beyond `localStorage`.

## Stack

Vite (react-ts) · Bun (`Bun.serve` API) · Tailwind v4 · shadcn/ui (nova)

See `PLAN.md` for scope.
