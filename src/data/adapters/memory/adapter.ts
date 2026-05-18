import type {
  EntityType,
  JsonlRecord,
  PersistenceAdapter,
} from "@/data/adapters/types"

export function createInMemoryAdapter(initialRecords: JsonlRecord[] = []): PersistenceAdapter {
  const records: JsonlRecord[] = [...initialRecords]
  let seeded = records.length > 0

  function currentRevision(entityType: EntityType, entityId: string) {
    const key = `${entityType}:${entityId}`
    return (
      records.filter((record) => `${record.entityType}:${record.entityId}` === key).length + 1
    )
  }

  return {
    readRecords() {
      return records.slice()
    },
    appendRecord(input) {
      const record: JsonlRecord = {
        entityType: input.entityType,
        entityId: input.entityId,
        revision: input.revision ?? currentRevision(input.entityType, input.entityId),
        timestamp: input.timestamp ?? new Date().toISOString(),
        payload: input.payload,
        deleted: input.deleted,
      }
      records.push(record)
      seeded = true
      return record
    },
    rewriteStore(newRecords) {
      records.length = 0
      records.push(...newRecords)
      seeded = records.length > 0
    },
    ensureSeeded(seed, force = false) {
      if (force || !seeded) {
        seed()
        seeded = true
      }
    },
  }
}
