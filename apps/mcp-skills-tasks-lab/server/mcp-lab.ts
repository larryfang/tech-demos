import { Client } from "@modelcontextprotocol/client"
import {
  SkillsClient,
  SkillVerificationError,
} from "@modelcontextprotocol/client/ext/skills"
import {
  InMemoryTransport,
  McpServer,
} from "@modelcontextprotocol/server"
import {
  memorySkillFiles,
  SkillsExtension,
  type Skill,
} from "@modelcontextprotocol/server/ext/skills"
import { loadSkills } from "@modelcontextprotocol/server/ext/skills/node"
import { join } from "node:path"
import { z } from "zod"
import { tamperBytes, verifyAgainstEntry, type VerifyResult } from "./digest.ts"
import {
  DEFAULT_PHASE_MS,
  defaultClock,
  fakeBrief,
  runResearchJob,
  type ResearchClock,
} from "./research.ts"
import { TaskError, TaskStore, type InputResponseMap, type LabTask } from "./tasks.ts"

export const TASKS_EXT = "io.modelcontextprotocol/tasks"
export const DEFAULT_SKILLS_ROOT = join(import.meta.dir, "../skills")

const TaskIdParams = z.object({ taskId: z.string() })
const UpdateParams = z
  .object({
    taskId: z.string(),
    inputResponses: z.record(z.string(), z.unknown()).optional(),
    focus: z.string().optional(),
  })
  .passthrough()
const EmptyResult = z.object({}).passthrough()
const TaskWire = z
  .object({
    resultType: z.string().optional(),
    taskId: z.string(),
    status: z.string(),
    statusMessage: z.string().optional(),
    createdAt: z.string(),
    lastUpdatedAt: z.string(),
    ttlMs: z.union([z.number(), z.null()]).optional(),
    pollIntervalMs: z.number().optional(),
    inputRequests: z.record(z.string(), z.unknown()).optional(),
    result: z.unknown().optional(),
    error: z.unknown().optional(),
    content: z.array(z.unknown()).optional(),
    structuredContent: z.unknown().optional(),
  })
  .passthrough()

export type SkillFileView = {
  uri: string
  path: string
  digest: string
  size: number
  mimeType?: string
  text?: string
  verified: boolean
  verify: VerifyResult
}

export type SkillView = {
  uri: string
  name: string
  description: string
  files: SkillFileView[]
}

export type TamperView = {
  uri: string
  published: VerifyResult
  workingCopy: VerifyResult
  publishedText?: string
  tamperedText: string
}

export type LabOptions = {
  skillsRoot?: string
  memoryFiles?: Record<string, string>
  phaseMs?: number
  clock?: ResearchClock
}

export class McpLab {
  readonly store: TaskStore
  readonly clock: ResearchClock
  private client!: Client
  private skillsClient!: SkillsClient
  private catalogEntries: Skill[] = []
  private readonly copies = new Map<string, Uint8Array>()
  private readonly originals = new Map<string, Uint8Array>()

  private constructor(store: TaskStore, clock: ResearchClock) {
    this.store = store
    this.clock = clock
  }

  static async start(options: LabOptions = {}): Promise<McpLab> {
    const store = new TaskStore()
    const clock = options.clock ?? defaultClock(options.phaseMs ?? DEFAULT_PHASE_MS)
    const lab = new McpLab(store, clock)

    const catalog = options.memoryFiles
      ? await SkillsExtension.load(memorySkillFiles(options.memoryFiles))
      : await loadSkills(options.skillsRoot ?? DEFAULT_SKILLS_ROOT)

    lab.catalogEntries = [...catalog.entries]

    const mcp = new McpServer(
      { name: "mcp-skills-tasks-lab", version: "0.1.0" },
      {
        capabilities: {
          tools: {},
          extensions: { [TASKS_EXT]: {} },
        },
        instructions:
          "Local lab: list skills, verify digests, run the research task.",
      },
    )

    catalog.attach(mcp)
    lab.registerTasks(mcp, store)
    lab.registerResearchTool(mcp, store, clock)

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    const client = new Client(
      { name: "mcp-skills-tasks-inspector", version: "0.1.0" },
      {
        capabilities: {
          extensions: { [TASKS_EXT]: {} },
        },
        versionNegotiation: { mode: "auto" },
      },
    )

    await Promise.all([mcp.connect(serverTransport), client.connect(clientTransport)])

    lab.client = client
    lab.skillsClient = new SkillsClient(client, { skipInvalid: true })
    return lab
  }

  async close(): Promise<void> {
    await this.client.close()
  }

  async listSkills(): Promise<SkillView[]> {
    const { skills } = await this.skillsClient.list()
    const views: SkillView[] = []
    for (const entry of skills) {
      views.push(await this.readSkill(entry))
    }
    return views
  }

  async tamper(uri: string): Promise<TamperView> {
    const { entry, resource } = this.findResource(uri)
    const publishedBytes = await this.readPublishedBytes(entry, resource.uri)
    const published = verifyAgainstEntry(resource, publishedBytes)
    const tampered = tamperBytes(publishedBytes)
    this.copies.set(resource.uri, tampered)
    this.originals.set(resource.uri, publishedBytes)
    const workingCopy = verifyAgainstEntry(resource, tampered)
    return {
      uri: resource.uri,
      published,
      workingCopy,
      publishedText: new TextDecoder().decode(publishedBytes),
      tamperedText: new TextDecoder().decode(tampered),
    }
  }

  restore(uri?: string): void {
    if (uri) {
      this.copies.delete(uri)
      this.originals.delete(uri)
      return
    }
    this.copies.clear()
    this.originals.clear()
  }

  workingCopy(uri: string): { bytes: Uint8Array; tampered: boolean } | undefined {
    const copy = this.copies.get(uri)
    if (copy) return { bytes: copy, tampered: true }
    const original = this.originals.get(uri)
    if (original) return { bytes: original, tampered: false }
    return undefined
  }

  async startResearch(topic = "MCP Skills and Tasks"): Promise<{
    task: ReturnType<TaskStore["snapshot"]>
    timeline: LabTask["timeline"]
  }> {
    const raw = await this.client.request(
      {
        method: "tools/call",
        params: {
          name: "research",
          arguments: { topic },
          _meta: {
            "io.modelcontextprotocol/clientCapabilities": {
              extensions: { [TASKS_EXT]: {} },
            },
          },
        },
      },
      TaskWire,
    )
    const taskId = pickTaskId(raw)
    const task = this.store.get(taskId)
    return { task: this.store.snapshot(task, "task"), timeline: task.timeline }
  }

  async getTask(taskId: string) {
    const raw = await this.client.request(
      { method: "tasks/get", params: { taskId } },
      TaskWire,
    )
    const task = this.store.get(taskId)
    return {
      task: this.store.snapshot(task, "complete"),
      wire: raw,
      timeline: task.timeline,
    }
  }

  async updateTask(taskId: string, focus: string) {
    await this.client.request(
      {
        method: "tasks/update",
        params: {
          taskId,
          focus,
          inputResponses: {
            focus: { action: "accept", content: { focus } },
          },
        },
      },
      EmptyResult,
    )
    const task = this.store.get(taskId)
    return { task: this.store.snapshot(task, "complete"), timeline: task.timeline }
  }

  async cancelTask(taskId: string) {
    await this.client.request(
      { method: "tasks/cancel", params: { taskId } },
      EmptyResult,
    )
    const task = this.store.get(taskId)
    return { task: this.store.snapshot(task, "complete"), timeline: task.timeline }
  }

  private async readSkill(entry: Skill): Promise<SkillView> {
    const files: SkillFileView[] = []
    const resources = entry.resources === "dynamic" ? [] : entry.resources
    for (const resource of resources) {
      const path = relativeSkillPath(entry.uri, resource.uri)
      let text: string | undefined
      let mimeType: string | undefined
      let verified = false
      let bytes: Uint8Array | undefined
      try {
        const file = await this.skillsClient.read(entry, path)
        text = file.text
        mimeType = file.mimeType
        verified = file.verified
        bytes = file.bytes
      } catch (error) {
        if (!(error instanceof SkillVerificationError)) throw error
        verified = false
      }
      const copy = this.copies.get(resource.uri)
      const checkBytes = copy ?? bytes
      const verify = checkBytes
        ? verifyAgainstEntry(resource, checkBytes)
        : {
            ok: false as const,
            reason: "digest" as const,
            digest: "",
            publishedDigest: resource.digest,
            size: 0,
            publishedSize: resource.size,
          }
      files.push({
        uri: resource.uri,
        path,
        digest: resource.digest,
        size: resource.size,
        mimeType,
        text: copy ? new TextDecoder().decode(copy) : text,
        verified: copy ? false : verified && verify.ok,
        verify,
      })
    }
    return {
      uri: entry.uri,
      name: String(entry.frontmatter.name),
      description: String(entry.frontmatter.description),
      files,
    }
  }

  private findResource(uri: string): { entry: Skill; resource: { uri: string; digest: string; size: number } } {
    for (const entry of this.catalogEntries) {
      if (entry.resources === "dynamic") continue
      const resource = entry.resources.find((item) => item.uri === uri)
      if (resource) return { entry, resource }
    }
    throw new Error(`Unknown skill file ${uri}`)
  }

  private async readPublishedBytes(
    entry: Skill,
    uri: string,
  ): Promise<Uint8Array> {
    const path = relativeSkillPath(entry.uri, uri)
    const file = await this.skillsClient.read(entry, path)
    return file.bytes
  }

  private registerTasks(mcp: McpServer, store: TaskStore) {
    mcp.server.setRequestHandler("tasks/get", { params: TaskIdParams, result: TaskWire }, (params) => {
      try {
        const task = store.get(params.taskId)
        return store.snapshot(task, "complete")
      } catch (error) {
        throw jsonRpc(error)
      }
    })
    mcp.server.setRequestHandler(
      "tasks/update",
      { params: UpdateParams, result: EmptyResult },
      (params, ctx) => {
        try {
          store.update(params.taskId, collectInputResponses(params, ctx))
          return { resultType: "complete" }
        } catch (error) {
          throw jsonRpc(error)
        }
      },
    )
    mcp.server.setRequestHandler("tasks/cancel", { params: TaskIdParams, result: EmptyResult }, (params) => {
      try {
        store.cancel(params.taskId)
        return { resultType: "complete" }
      } catch (error) {
        throw jsonRpc(error)
      }
    })
  }

  private registerResearchTool(mcp: McpServer, store: TaskStore, clock: ResearchClock) {
    mcp.registerTool(
      "research",
      {
        title: "Research",
        description:
          "Fake long-running research job. Returns an MCP task, pauses for a focus string, then completes.",
        inputSchema: z.object({
          topic: z.string().optional(),
        }),
      },
      async ({ topic }) => {
        const task = store.create(topic?.trim() || "MCP Skills and Tasks")
        void runResearchJob(store, task.taskId, clock).catch((error) => {
          console.error("research job failed", error)
        })
        const wire = store.snapshot(task, "task")
        return {
          ...wire,
          content: [
            {
              type: "text" as const,
              text: `Task ${task.taskId} started`,
            },
          ],
        }
      },
    )
  }
}

function collectInputResponses(
  params: { inputResponses?: unknown; focus?: string },
  ctx: { mcpReq?: { inputResponses?: unknown } },
): InputResponseMap {
  const fromParams = asResponseMap(params.inputResponses)
  const fromCtx = asResponseMap(ctx.mcpReq?.inputResponses)
  const merged = { ...fromCtx, ...fromParams }
  if (params.focus && !merged.focus) {
    merged.focus = { action: "accept", content: { focus: params.focus } }
  }
  return merged
}

function asResponseMap(value: unknown): InputResponseMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  return value as InputResponseMap
}

function pickTaskId(raw: z.infer<typeof TaskWire>): string {
  if (typeof raw.taskId === "string" && raw.taskId.length > 0) return raw.taskId
  const structured = raw.structuredContent
  if (structured && typeof structured === "object" && "taskId" in structured) {
    const id = (structured as { taskId: unknown }).taskId
    if (typeof id === "string") return id
  }
  throw new Error("tools/call did not return a taskId")
}

export function relativeSkillPath(skillMdUri: string, fileUri: string): string {
  const root = skillMdUri.replace(/SKILL\.md$/i, "")
  if (fileUri.startsWith(root)) return fileUri.slice(root.length)
  const parts = fileUri.split("/")
  return parts.slice(2).join("/")
}

function jsonRpc(error: unknown): Error {
  if (error instanceof TaskError) {
    const wrapped = new Error(error.message)
    Object.assign(wrapped, { code: error.code })
    return wrapped
  }
  return error instanceof Error ? error : new Error(String(error))
}

export { fakeBrief, SkillVerificationError }
