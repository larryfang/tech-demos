import { describe, expect, test } from "bun:test"
import { SkillVerificationError } from "@modelcontextprotocol/client/ext/skills"
import { Client } from "@modelcontextprotocol/client"
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills"
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server"
import { memorySkillFiles, SkillsExtension } from "@modelcontextprotocol/server/ext/skills"
import { McpLab } from "./mcp-lab.ts"
import { skillDigest, tamperBytes } from "./digest.ts"

const SKILL_MD = `---
name: digest-check
description: Verify file digests.
---
# Digest check
`

describe("skills listing", () => {
  test("lab lists the three published skills", async () => {
    const lab = await McpLab.start({ phaseMs: 10 })
    try {
      const skills = await lab.listSkills()
      const names = skills.map((skill) => skill.name).sort()
      expect(names).toEqual(["digest-check", "research-brief", "task-lab"])
      const digest = skills.find((skill) => skill.name === "digest-check")
      expect(digest?.files.some((file) => file.path === "SKILL.md")).toBe(true)
      expect(digest?.files.every((file) => file.verified)).toBe(true)
      expect(digest?.files.every((file) => file.verify.ok)).toBe(true)
    } finally {
      await lab.close()
    }
  })

  test("tamper fails verification on a file copy; published read still passes", async () => {
    const lab = await McpLab.start({ phaseMs: 10 })
    try {
      const skills = await lab.listSkills()
      const file = skills[0]?.files.find((item) => item.path === "SKILL.md")
      expect(file).toBeDefined()
      const tamper = await lab.tamper(file!.uri)
      expect(tamper.published.ok).toBe(true)
      expect(tamper.workingCopy.ok).toBe(false)
      if (tamper.workingCopy.ok) throw new Error("expected fail")
      expect(tamper.workingCopy.reason).toBe("digest")
      const after = await lab.listSkills()
      const listed = after
        .flatMap((skill) => skill.files)
        .find((item) => item.uri === file!.uri)
      expect(listed?.verified).toBe(false)
      lab.restore(file!.uri)
      const restored = await lab.listSkills()
      const ok = restored
        .flatMap((skill) => skill.files)
        .find((item) => item.uri === file!.uri)
      expect(ok?.verified).toBe(true)
    } finally {
      await lab.close()
    }
  })
})

describe("SkillsClient digest check (SDK)", () => {
  test("read fails after mutating memory files without reload", async () => {
    const files: Record<string, string> = {
      "digest-check/SKILL.md": SKILL_MD,
    }
    const catalog = await SkillsExtension.load(memorySkillFiles(files))
    const mcp = new McpServer({ name: "skills-test", version: "0.0.0" })
    catalog.attach(mcp)
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    const client = new Client(
      { name: "skills-test-client", version: "0.0.0" },
      { versionNegotiation: { mode: "auto" } },
    )
    await Promise.all([mcp.connect(serverTransport), client.connect(clientTransport)])
    const skills = new SkillsClient(client)
    try {
      const { skills: entries } = await skills.list()
      const entry = entries[0]
      expect(entry).toBeDefined()
      const ok = await skills.read(entry!)
      expect(ok.verified).toBe(true)
      expect(skillDigest(ok.bytes)).toBe(
        entry!.resources === "dynamic" ? "" : entry!.resources[0]?.digest,
      )
      files["digest-check/SKILL.md"] = new TextDecoder().decode(tamperBytes(ok.bytes))
      let failed: unknown
      try {
        await skills.read(entry!)
      } catch (error) {
        failed = error
      }
      expect(failed).toBeDefined()
      const message = failed instanceof Error ? failed.message : String(failed)
      expect(
        failed instanceof SkillVerificationError || message.includes("changed since"),
      ).toBe(true)
    } finally {
      await client.close()
    }
  })
})
