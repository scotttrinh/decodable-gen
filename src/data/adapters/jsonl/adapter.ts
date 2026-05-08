import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"

import {
  entityTypes,
  type EntityType,
  type JsonlRecord,
  type PersistenceAdapter,
  type StoreIndex,
} from "@/data/adapters/types"
import { normalizeRecords } from "@/data/adapters/jsonl/migrations"
import { resolveJsonlPaths } from "@/data/adapters/jsonl/paths"

const emptyIndex = (): StoreIndex => ({
  updatedAt: new Date().toISOString(),
  latestByEntityKey: {},
  entityIdsByType: Object.fromEntries(entityTypes.map((entityType) => [entityType, []])) as unknown as Record<
    EntityType,
    string[]
  >,
})

function normalizeIndex(index: Partial<StoreIndex>): StoreIndex {
  const entityIdsByType = Object.fromEntries(
    entityTypes.map((entityType) => [
      entityType,
      Array.isArray(index.entityIdsByType?.[entityType]) ? index.entityIdsByType[entityType] : [],
    ]),
  ) as unknown as Record<EntityType, string[]>

  return {
    updatedAt: typeof index.updatedAt === "string" ? index.updatedAt : new Date().toISOString(),
    latestByEntityKey: index.latestByEntityKey ?? {},
    entityIdsByType,
  }
}

export function createJsonlAdapter(rootDir?: string): PersistenceAdapter {
  const { dataDir, recordsPath, indexPath } = resolveJsonlPaths(rootDir)

  function ensureDataDir() {
    if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true })
  }

  function readIndex(): StoreIndex {
    ensureDataDir()
    if (!existsSync(indexPath)) return emptyIndex()
    try {
      return normalizeIndex(JSON.parse(readFileSync(indexPath, "utf8")) as Partial<StoreIndex>)
    } catch {
      return emptyIndex()
    }
  }

  function writeIndex(index: StoreIndex) {
    ensureDataDir()
    writeFileSync(indexPath, `${JSON.stringify(normalizeIndex(index), null, 2)}\n`)
  }

  function readRawRecords(): JsonlRecord[] {
    ensureDataDir()
    if (!existsSync(recordsPath)) return []
    const text = readFileSync(recordsPath, "utf8").trim()
    if (!text) return []
    return text
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as JsonlRecord)
  }

  function rebuildIndex(records: JsonlRecord[]): StoreIndex {
    const index = emptyIndex()
    index.updatedAt = new Date().toISOString()
    for (const record of records) {
      index.latestByEntityKey[`${record.entityType}:${record.entityId}`] = record.revision
      const ids = index.entityIdsByType[record.entityType]
      if (!ids.includes(record.entityId)) ids.push(record.entityId)
    }
    return index
  }

  function rewriteStore(records: JsonlRecord[]) {
    ensureDataDir()
    writeFileSync(recordsPath, `${records.map((record) => JSON.stringify(record)).join("\n")}\n`)
    writeIndex(rebuildIndex(records))
  }

  function readRecords(): JsonlRecord[] {
    const rawRecords = readRawRecords()
    if (rawRecords.length === 0) return []
    const normalized = normalizeRecords(rawRecords)
    const rawSerialized = rawRecords.map((record) => JSON.stringify(record))
    const normalizedSerialized = normalized.map((record) => JSON.stringify(record))
    if (
      rawSerialized.length !== normalizedSerialized.length ||
      rawSerialized.some((line, index) => line !== normalizedSerialized[index])
    ) {
      rewriteStore(normalized)
    }
    return normalized
  }

  function currentRevision(records: JsonlRecord[], entityType: EntityType, entityId: string) {
    const key = `${entityType}:${entityId}`
    return (
      records.filter((record) => `${record.entityType}:${record.entityId}` === key).length + 1
    )
  }

  function appendRecord(input: Parameters<PersistenceAdapter["appendRecord"]>[0]): JsonlRecord {
    ensureDataDir()
    const records = readRecords()
    const record: JsonlRecord = {
      entityType: input.entityType,
      entityId: input.entityId,
      revision: input.revision ?? currentRevision(records, input.entityType, input.entityId),
      timestamp: input.timestamp ?? new Date().toISOString(),
      payload: input.payload,
    }
    appendFileSync(recordsPath, `${JSON.stringify(record)}\n`)

    const index = readIndex()
    index.updatedAt = new Date().toISOString()
    index.latestByEntityKey[`${record.entityType}:${record.entityId}`] = record.revision
    const ids = index.entityIdsByType[record.entityType]
    if (!ids.includes(record.entityId)) ids.push(record.entityId)
    writeIndex(index)
    return record
  }

  function ensureSeeded(seed: () => void) {
    ensureDataDir()
    if (!existsSync(recordsPath) || readFileSync(recordsPath, "utf8").trim() === "") {
      seed()
    }
  }

  return {
    readRecords,
    appendRecord,
    ensureSeeded,
  }
}
