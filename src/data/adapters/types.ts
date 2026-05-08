export const entityTypes = [
  "world",
  "book",
  "draft",
  "version",
  "assetProject",
  "assetProjectVersion",
  "chapter",
  "page",
  "character",
  "setting",
  "illustration",
  "generationJob",
] as const

export type EntityType = (typeof entityTypes)[number]

export type JsonlRecord = {
  entityType: EntityType
  entityId: string
  revision: number
  timestamp: string
  payload: unknown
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
  }): JsonlRecord
  ensureSeeded(seed: () => void): void
}
