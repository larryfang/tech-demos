import type { Bot, MockIssue, RouteDecision, RouteMatch } from "../types.ts"

function haystack(issue: MockIssue): string {
  return `${issue.title}\n${issue.body}`.toLowerCase()
}

function matchRule(issue: MockIssue, bot: Bot): RouteMatch[] {
  const text = haystack(issue)
  const matches: RouteMatch[] = []

  for (const rule of bot.rules) {
    const pattern = rule.pattern
    const needle = pattern.toLowerCase()

    if (rule.kind === "label") {
      const hit = issue.labels.find((label) => label.toLowerCase() === needle)
      if (hit) {
        matches.push({
          ruleId: rule.id,
          kind: rule.kind,
          pattern,
          evidence: `label:${hit}`,
          weight: rule.weight,
        })
      }
      continue
    }

    if (rule.kind === "keyword") {
      if (text.includes(needle)) {
        const source = issue.title.toLowerCase().includes(needle)
          ? "title"
          : "body"
        matches.push({
          ruleId: rule.id,
          kind: rule.kind,
          pattern,
          evidence: `${source} contains “${pattern}”`,
          weight: rule.weight,
        })
      }
      continue
    }

    const pathHit = issue.paths.find((file) =>
      file.toLowerCase().includes(needle),
    )
    if (pathHit) {
      matches.push({
        ruleId: rule.id,
        kind: rule.kind,
        pattern,
        evidence: pathHit,
        weight: rule.weight,
      })
    }
  }

  return matches
}

function summarize(decision: {
  botName: string
  modelRoute: string
  score: number
  matches: RouteMatch[]
  overridden: boolean
  fallback: boolean
}): string {
  if (decision.overridden) {
    return `Manual override → ${decision.botName} on ${decision.modelRoute} (score ${decision.score}).`
  }
  if (decision.fallback) {
    return `No rule matched. Fallback → ${decision.botName} on ${decision.modelRoute}.`
  }
  const bits = decision.matches
    .slice()
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
    .map((match) => `${match.kind}:${match.pattern} +${match.weight}`)
  return `${decision.botName} on ${decision.modelRoute} wins with score ${decision.score} (${bits.join(", ")}).`
}

export function routeIssue(
  issue: MockIssue,
  bots: Bot[],
  overrideBotId?: string,
): RouteDecision {
  if (bots.length === 0) {
    throw new Error("No bots defined")
  }

  const scored = bots.map((bot) => {
    const matches = matchRule(issue, bot)
    const score = matches.reduce((sum, match) => sum + match.weight, 0)
    return { bot, matches, score }
  })

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return a.bot.name.localeCompare(b.bot.name)
  })

  let chosen = scored[0]
  let overridden = false
  let fallback = chosen.score === 0

  if (overrideBotId) {
    const forced = scored.find((row) => row.bot.id === overrideBotId)
    if (!forced) {
      throw new Error(`Unknown bot override: ${overrideBotId}`)
    }
    chosen = forced
    overridden = true
    fallback = false
  }

  const decision: RouteDecision = {
    botId: chosen.bot.id,
    botName: chosen.bot.name,
    modelRoute: chosen.bot.modelRoute,
    score: chosen.score,
    matches: chosen.matches,
    scores: scored.map((row) => ({
      botId: row.bot.id,
      botName: row.bot.name,
      modelRoute: row.bot.modelRoute,
      score: row.score,
    })),
    overridden,
    fallback,
    summary: "",
  }
  decision.summary = summarize(decision)
  return decision
}
