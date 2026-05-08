import type { EntityType, JsonlRecord, PersistenceAdapter } from "@/data/adapters/types"
import type { Repository } from "@/data/repository"

export type MigrationContext = {
  records: JsonlRecord[]
  record: JsonlRecord
}

export type Migrator = (payload: unknown, ctx: MigrationContext) => unknown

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
  migrate?: Migrator,
): Repository<T> {
  function parseRecord(record: JsonlRecord, records: JsonlRecord[]): T {
    const payload = migrate ? migrate(record.payload, { records, record }) : record.payload
    return schema.parse(payload)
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
      return parseRecord(record, records)
    },
    findAll() {
      const records = adapter.readRecords()
      return latestByType(records, entityType).map((record) => parseRecord(record, records))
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
