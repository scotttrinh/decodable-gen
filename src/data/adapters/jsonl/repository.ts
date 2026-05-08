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

  return {
    find(id) {
      const records = adapter.readRecords()
      const map = new Map<string, JsonlRecord>()
      for (const record of records) {
        if (record.entityType === entityType && record.entityId === id) {
          map.set(record.entityId, record)
        }
      }
      const record = map.get(id)
      if (!record) return undefined
      return parseRecord(record)
    },
    findAll() {
      const records = adapter.readRecords()
      return latestByType(records, entityType).map((record) => parseRecord(record))
    },
    upsert(entity) {
      adapter.appendRecord({
        entityType,
        entityId: entity.id,
        payload: entity,
      })
      return entity
    },
  }
}
