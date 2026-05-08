import type { JsonlRecord } from "@/data/adapters/types"
import type { Migrator } from "@/data/adapters/jsonl/repository"

const WORLD_BEARING_TYPES = new Set([
  "book",
  "page",
  "character",
  "setting",
  "assetProject",
  "assetProjectVersion",
])

export function inferLegacyWorldId(records: JsonlRecord[]) {
  const worldRecord = records.find((record) => record.entityType === "world")
  if (worldRecord) return worldRecord.entityId

  const worldIdFromPayload = records.find((record) => {
    if (!WORLD_BEARING_TYPES.has(record.entityType)) return false
    return typeof (record.payload as Record<string, unknown> | undefined)?.worldId === "string"
  })
  return typeof (worldIdFromPayload?.payload as Record<string, unknown> | undefined)?.worldId === "string"
    ? String((worldIdFromPayload?.payload as Record<string, unknown>).worldId)
    : "world-default"
}

function withWorldId(payload: unknown, worldId: string) {
  const raw = (payload ?? {}) as Record<string, unknown>
  return {
    ...raw,
    worldId: typeof raw.worldId === "string" ? raw.worldId : worldId,
  }
}

export const backfillWorldId: Migrator = (payload, { records }) => {
  return withWorldId(payload, inferLegacyWorldId(records))
}

export const backfillAssetProjectVersionWorldId: Migrator = (payload, { records }) => {
  const worldId = inferLegacyWorldId(records)
  const raw = (payload ?? {}) as Record<string, unknown>
  const snapshot = (raw.snapshot ?? {}) as Record<string, unknown>
  const project = (snapshot.project ?? {}) as Record<string, unknown>
  return {
    ...raw,
    worldId: typeof raw.worldId === "string" ? raw.worldId : worldId,
    snapshot: {
      project: {
        ...project,
        worldId: typeof project.worldId === "string" ? project.worldId : worldId,
      },
    },
  }
}

export const backfillVersionPayload: Migrator = (payload, { records }) => {
  const worldId = inferLegacyWorldId(records)
  const raw = (payload ?? {}) as Record<string, unknown>
  const snapshot = (raw.snapshot ?? {}) as Record<string, unknown>
  const book = (snapshot.book ?? {}) as Record<string, unknown>
  const draft = snapshot.draft ?? {}
  const chapters = Array.isArray(snapshot.chapters) ? snapshot.chapters : []
  const pages = Array.isArray(snapshot.pages) ? snapshot.pages : []
  const characters = Array.isArray(snapshot.characters) ? snapshot.characters : []
  const settings = Array.isArray(snapshot.settings) ? snapshot.settings : []
  const versionWorldId =
    typeof book.worldId === "string"
      ? book.worldId
      : typeof raw.worldId === "string"
        ? raw.worldId
        : worldId

  const snapshotWorld = (typeof snapshot.world === "object" && snapshot.world
    ? (snapshot.world as Record<string, unknown>)
    : {}) as Record<string, unknown>
  const now = new Date().toISOString()

  return {
    ...raw,
    snapshot: {
      world: {
        id: versionWorldId,
        name: typeof snapshotWorld.name === "string" ? snapshotWorld.name : "World",
        description: typeof snapshotWorld.description === "string" ? snapshotWorld.description : "",
        createdAt: typeof snapshotWorld.createdAt === "string" ? snapshotWorld.createdAt : now,
        updatedAt: typeof snapshotWorld.updatedAt === "string" ? snapshotWorld.updatedAt : now,
      },
      book: { ...book, worldId: versionWorldId },
      draft,
      chapters,
      pages: pages.map((page) => withWorldId(page, versionWorldId)),
      characters: characters.map((character) => withWorldId(character, versionWorldId)),
      settings: settings.map((setting) => withWorldId(setting, versionWorldId)),
    },
  }
}
