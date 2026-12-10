import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import { DEFAULT_BOTS } from "../fixtures/bots.ts"
import type { Bot, LineComment, Task } from "../types.ts"

export type LabState = {
  bots: Bot[]
  tasks: Task[]
  comments: LineComment[]
}

function fileFor(dataDir: string, name: string): string {
  return path.join(dataDir, name)
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(file, "utf8")
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8")
  await rename(tmp, file)
}

export async function loadState(dataDir: string): Promise<LabState> {
  await mkdir(dataDir, { recursive: true })
  const bots = await readJson<Bot[]>(fileFor(dataDir, "bots.json"), [])
  const tasks = await readJson<Task[]>(fileFor(dataDir, "tasks.json"), [])
  const comments = await readJson<LineComment[]>(
    fileFor(dataDir, "comments.json"),
    [],
  )
  return {
    bots: bots.length > 0 ? bots : structuredClone(DEFAULT_BOTS),
    tasks,
    comments,
  }
}

export async function saveBots(dataDir: string, bots: Bot[]): Promise<void> {
  await writeJson(fileFor(dataDir, "bots.json"), bots)
}

export async function saveTasks(dataDir: string, tasks: Task[]): Promise<void> {
  await writeJson(fileFor(dataDir, "tasks.json"), tasks)
}

export async function saveComments(
  dataDir: string,
  comments: LineComment[],
): Promise<void> {
  await writeJson(fileFor(dataDir, "comments.json"), comments)
}
