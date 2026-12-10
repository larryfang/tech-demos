export function isLiveAvailable(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function anthropicConfig() {
  return {
    apiKey: process.env.ANTHROPIC_API_KEY?.trim() ?? "",
    model: process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-5",
  };
}
