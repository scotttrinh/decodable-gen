import type { EntityType, JsonlRecord, PersistenceAdapter } from "@/data/adapters/types"
import type { Repository } from "@/data/repository"

type Schema<T> = { parse(input: unknown): T }

export function latestByType(records: JsonlRecord[], entityType: EntityType) {
  const map = new Map<string, JsonlRecord>()
  for (const record of records) {
    if (record.entityType !== entityType) continue
    map.set(record.entityId, record)
  }
  return [...map.values()]
}

export function createRecordRepository<T extends { id: string }>(
  adapter: PersistenceAdapter,
  entityType: EntityType,
  schema: Schema<T>,
): Repository<T> {
  function parseRecord(record: JsonlRecord): T {
    return schema.parse(record.payload)
  }

  function findLatestRecord(id: string) {
    const records = adapter.readRecords()
    const map = new Map<string, JsonlRecord>()
    for (const record of records) {
      if (record.entityType === entityType && record.entityId === id) {
        map.set(record.entityId, record)
      }
    }
    return map.get(id)
  }

  return {
    find(id) {
      const record = findLatestRecord(id)
      if (!record || record.deleted) return undefined
      return parseRecord(record)
    },
    findAll() {
      const records = adapter.readRecords()
      return latestByType(records, entityType)
        .filter((record) => !record.deleted)
        .map((record) => parseRecord(record))
    },
    upsert(entity) {
      adapter.appendRecord({
        entityType,
        entityId: entity.id,
        payload: entity,
      })
      return entity
    },
    delete(id) {
      const existing = findLatestRecord(id)
      if (!existing) return false
      adapter.appendRecord({
        entityType,
        entityId: id,
        payload: null,
        deleted: true,
      })
      return true
    },
  }
}
