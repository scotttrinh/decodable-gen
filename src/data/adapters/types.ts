export const entityTypes = [
  "world",
  "book",
  "draft",
  "version",
  "page",
  "character",
  "setting",
  "imageGeneration",
  "illustration",
  "generationJob",
  "creationCommand",
  "creationEvent",
  "migration",
  "style",
] as const

export type EntityType = (typeof entityTypes)[number]

export type JsonlRecord = {
  entityType: EntityType
  entityId: string
  revision: number
  timestamp: string
  payload: unknown
  deleted?: boolean
}

export type StoreIndex = {
  updatedAt: string
  latestByEntityKey: Record<string, number>
  entityIdsByType: Record<EntityType, string[]>
}

export interface PersistenceAdapter {
  readRecords(): JsonlRecord[]
  appendRecord(record: Omit<JsonlRecord, "revision" | "timestamp"> & {
    revision?: number
    timestamp?: string
    internal?: boolean
  }): JsonlRecord
  rewriteStore(records: JsonlRecord[]): void
  ensureSeeded(seed: () => void, force?: boolean): void
}
