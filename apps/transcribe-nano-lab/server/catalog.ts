import type { SampleClip, TranscriptWord } from "../src/lib/types"

export type FixtureClip = SampleClip & {
  fixtureText: string
  fixtureWords: TranscriptWord[]
}

export const SAMPLES: FixtureClip[] = [
  {
    id: "missed-callback",
    title: "Missed callback",
    blurb: "Fake Northwind voicemail asking to reschedule a Sinch Voice demo.",
    filename: "missed-callback.wav",
    durationSec: 11.766,
    sha256: "2019ee00390c20b1b0b39f315f9ec6e37da5a61a8b0008b0860b78bf477f3317",
    reference:
      "Hi, this is Avery from Northwind Logistics. Sorry I missed you. Could you call me back about the Sinch Voice demo at 3 PM tomorrow? Thanks.",
    fixtureText:
      "Hi this is Avery from Northwind Logistics Sorry I missed you Could you call me back about the Sinch Voice demo at 3 PM tomorrow Thanks",
    fixtureWords: [
      { text: "Hi", start: 0.28, end: 0.71 },
      { text: "this", start: 0.71, end: 1.13 },
      { text: "is", start: 1.13, end: 1.56 },
      { text: "Avery", start: 1.56, end: 1.99 },
      { text: "from", start: 1.99, end: 2.41 },
      { text: "Northwind", start: 2.41, end: 2.84 },
      { text: "Logistics", start: 2.84, end: 3.26 },
      { text: "Sorry", start: 3.26, end: 3.69 },
      { text: "I", start: 3.69, end: 4.12 },
      { text: "missed", start: 4.12, end: 4.54 },
      { text: "you", start: 4.54, end: 4.97 },
      { text: "Could", start: 4.97, end: 5.4 },
      { text: "you", start: 5.4, end: 5.82 },
      { text: "call", start: 5.82, end: 6.25 },
      { text: "me", start: 6.25, end: 6.68 },
      { text: "back", start: 6.68, end: 7.1 },
      { text: "about", start: 7.1, end: 7.53 },
      { text: "the", start: 7.53, end: 7.95 },
      { text: "Sinch", start: 7.95, end: 8.38 },
      { text: "Voice", start: 8.38, end: 8.81 },
      { text: "demo", start: 8.81, end: 9.23 },
      { text: "at", start: 9.23, end: 9.66 },
      { text: "3", start: 9.66, end: 10.09 },
      { text: "PM", start: 10.09, end: 10.51 },
      { text: "tomorrow", start: 10.51, end: 10.94 },
      { text: "Thanks", start: 10.94, end: 11.37 },
    ],
  },
  {
    id: "hold-queue",
    title: "Hold queue",
    blurb: "Fake Acme Support IVR hold message (fixture swaps specialist → agent).",
    filename: "hold-queue.wav",
    durationSec: 9.91575,
    sha256: "8552fda2db9c71c320d82e1423669bdea3e75e5bb8a39afb35e1a18c895e8e30",
    reference:
      "Thank you for calling Acme Support. Your call is important. Please stay on the line. A specialist will be with you shortly.",
    fixtureText:
      "Thank you for calling Acme Support Your call is important Please stay on the line An agent will be with you shortly",
    fixtureWords: [
      { text: "Thank", start: 0.28, end: 0.7 },
      { text: "you", start: 0.7, end: 1.12 },
      { text: "for", start: 1.12, end: 1.54 },
      { text: "calling", start: 1.54, end: 1.96 },
      { text: "Acme", start: 1.96, end: 2.38 },
      { text: "Support", start: 2.38, end: 2.8 },
      { text: "Your", start: 2.8, end: 3.22 },
      { text: "call", start: 3.22, end: 3.64 },
      { text: "is", start: 3.64, end: 4.06 },
      { text: "important", start: 4.06, end: 4.48 },
      { text: "Please", start: 4.48, end: 4.9 },
      { text: "stay", start: 4.9, end: 5.32 },
      { text: "on", start: 5.32, end: 5.74 },
      { text: "the", start: 5.74, end: 6.16 },
      { text: "line", start: 6.16, end: 6.58 },
      { text: "An", start: 6.58, end: 7 },
      { text: "agent", start: 7, end: 7.42 },
      { text: "will", start: 7.42, end: 7.84 },
      { text: "be", start: 7.84, end: 8.26 },
      { text: "with", start: 8.26, end: 8.68 },
      { text: "you", start: 8.68, end: 9.1 },
      { text: "shortly", start: 9.1, end: 9.52 },
    ],
  },
  {
    id: "appointment-confirm",
    title: "Appointment confirm",
    blurb: "Fake River Clinic reminder (fixture spells 1/2 as one/two).",
    filename: "appointment-confirm.wav",
    durationSec: 9.273063,
    sha256: "8dd34425ddc94b26ba34547c9d5b319b8836713156fa62f74d21d04df1035714",
    reference:
      "This is a reminder from River Clinic. Your appointment is Tuesday at 10 AM. Reply 1 to confirm or 2 to reschedule.",
    fixtureText:
      "This is a reminder from River Clinic Your appointment is Tuesday at 10 AM Reply one to confirm or two to reschedule",
    fixtureWords: [
      { text: "This", start: 0.28, end: 0.67 },
      { text: "is", start: 0.67, end: 1.06 },
      { text: "a", start: 1.06, end: 1.45 },
      { text: "reminder", start: 1.45, end: 1.84 },
      { text: "from", start: 1.84, end: 2.23 },
      { text: "River", start: 2.23, end: 2.62 },
      { text: "Clinic", start: 2.62, end: 3.01 },
      { text: "Your", start: 3.01, end: 3.4 },
      { text: "appointment", start: 3.4, end: 3.8 },
      { text: "is", start: 3.8, end: 4.19 },
      { text: "Tuesday", start: 4.19, end: 4.58 },
      { text: "at", start: 4.58, end: 4.97 },
      { text: "10", start: 4.97, end: 5.36 },
      { text: "AM", start: 5.36, end: 5.75 },
      { text: "Reply", start: 5.75, end: 6.14 },
      { text: "one", start: 6.14, end: 6.53 },
      { text: "to", start: 6.53, end: 6.92 },
      { text: "confirm", start: 6.92, end: 7.31 },
      { text: "or", start: 7.31, end: 7.7 },
      { text: "two", start: 7.7, end: 8.09 },
      { text: "to", start: 8.09, end: 8.48 },
      { text: "reschedule", start: 8.48, end: 8.87 },
    ],
  },
]

export function publicSamples(): SampleClip[] {
  return SAMPLES.map(({ fixtureText: _t, fixtureWords: _w, ...sample }) => sample)
}

export function sampleById(id: string): FixtureClip | undefined {
  return SAMPLES.find((sample) => sample.id === id)
}

export function matchSample(opts: {
  sampleId?: string
  filename?: string
  sha256?: string
}): FixtureClip | undefined {
  if (opts.sampleId) return sampleById(opts.sampleId)
  if (opts.sha256) {
    const byHash = SAMPLES.find((sample) => sample.sha256 === opts.sha256)
    if (byHash) return byHash
  }
  if (opts.filename) {
    const base = opts.filename.toLowerCase()
    return SAMPLES.find(
      (sample) =>
        sample.filename.toLowerCase() === base ||
        sample.id === base.replace(/\.[^.]+$/, ""),
    )
  }
  return undefined
}
