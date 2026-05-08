import type { World } from "@/modules/world/types"
import type { Workspace } from "@/modules/workspace/facade"

function makeSlug(value: string) {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `world-${crypto.randomUUID().slice(0, 8)}`
  )
}

function buildWorldId(name: string) {
  return `world-${makeSlug(name).slice(0, 32)}-${crypto.randomUUID().slice(0, 8)}`
}

export function getPrimaryWorldId(workspace: Workspace) {
  return workspace.worlds.findAll()[0]?.id ?? "world-default"
}

export function createWorld(
  workspace: Workspace,
  input?: {
    name?: string
    description?: string
    tagline?: string
    genre?: string
    audience?: string
    styleGuide?: string
    canonNotes?: string
    coverImageUrl?: string
  },
): World {
  workspace.ensureSeeded()
  const now = new Date().toISOString()
  const name = input?.name?.trim() || "Untitled World"
  const world: World = {
    id: buildWorldId(name),
    name,
    description: input?.description?.trim() || "",
    tagline: input?.tagline?.trim() || undefined,
    genre: input?.genre?.trim() || undefined,
    audience: input?.audience?.trim() || undefined,
    styleGuide: input?.styleGuide?.trim() || undefined,
    canonNotes: input?.canonNotes?.trim() || undefined,
    coverImageUrl: input?.coverImageUrl?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  }
  return workspace.worlds.upsert(world)
}

export function updateWorld(workspace: Workspace, worldId: string, patch: Partial<World>) {
  const world = workspace.worlds.find(worldId)
  if (!world) throw new Error(`World ${worldId} not found`)
  return workspace.worlds.upsert({
    ...world,
    ...patch,
    updatedAt: new Date().toISOString(),
  })
}
