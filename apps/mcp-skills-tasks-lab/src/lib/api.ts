import type { SkillView, TaskPayload } from "./types"

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json()) as T & { error?: string }
  if (!response.ok) {
    throw new Error(body.error ?? `${response.status} ${path}`)
  }
  return body
}

export function listSkills() {
  return request<{ skills: SkillView[] }>("/api/skills")
}

export function tamperSkill(uri: string) {
  return request<{
    uri: string
    published: SkillView["files"][number]["verify"]
    workingCopy: SkillView["files"][number]["verify"]
  }>("/api/skills/tamper", {
    method: "POST",
    body: JSON.stringify({ uri }),
  })
}

export function restoreSkills(uri?: string) {
  return request<{ skills: SkillView[] }>("/api/skills/restore", {
    method: "POST",
    body: JSON.stringify({ uri }),
  })
}

export function startResearch(topic?: string) {
  return request<TaskPayload>("/api/research", {
    method: "POST",
    body: JSON.stringify({ topic }),
  })
}

export function getTask(taskId: string) {
  return request<TaskPayload>(`/api/tasks/${encodeURIComponent(taskId)}`)
}

export function updateTask(taskId: string, focus: string) {
  return request<TaskPayload>(`/api/tasks/${encodeURIComponent(taskId)}/update`, {
    method: "POST",
    body: JSON.stringify({ focus }),
  })
}

export function cancelTask(taskId: string) {
  return request<TaskPayload>(`/api/tasks/${encodeURIComponent(taskId)}/cancel`, {
    method: "POST",
  })
}
