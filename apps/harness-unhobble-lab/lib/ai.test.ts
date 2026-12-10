import { describe, expect, test } from "bun:test";
import { parseAiFindings } from "@/lib/ai";

const SOURCE = "IMPORTANT: You MUST be extra careful.\n";

describe("parseAiFindings", () => {
  test("reads a fenced JSON array and clips evidence to the source", () => {
    const raw = `Here you go
\`\`\`json
[{"ruleId":"boosters","start":0,"end":9,"evidence":"IMPORTANT","why":"Booster.","suggestion":"Skip the booster."}]
\`\`\``;
    const findings = parseAiFindings(raw, SOURCE);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.ruleId).toBe("boosters");
    expect(findings[0]?.source).toBe("ai");
    expect(findings[0]?.evidence).toBe("IMPORTANT");
  });

  test("drops unknown rules and bad offsets", () => {
    const raw = JSON.stringify([
      { ruleId: "not-a-rule", start: 0, end: 4 },
      { ruleId: "boosters", start: -1, end: 4 },
      { ruleId: "boosters", start: 0, end: 9999 },
    ]);
    expect(parseAiFindings(raw, SOURCE)).toEqual([]);
  });
});
