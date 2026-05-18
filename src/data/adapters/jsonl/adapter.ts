import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  entityTypes,
  type EntityType,
  type JsonlRecord,
  type PersistenceAdapter,
  type StoreIndex,
} from "@/data/adapters/types"
import { resolveJsonlPaths } from "@/data/adapters/jsonl/paths"
import type { MigrationRecordPayload } from "@/data/migrations/types"

export class MigrationsPendingError extends Error {
  constructor(public pendingIds: string[]) {
    super(`Migrations pending: ${pendingIds.join(", ")}. Run "pnpm run migrate:up" to apply them.`)
    this.name = "MigrationsPendingError"
  }
}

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

export function createJsonlAdapter(
  rootDirOrOptions?: string | { rootDir?: string; skipMigrationGuard?: boolean },
): PersistenceAdapter {
  const rootDir = typeof rootDirOrOptions === "string" ? rootDirOrOptions : rootDirOrOptions?.rootDir
  const skipMigrationGuard = typeof rootDirOrOptions === "object" ? !!rootDirOrOptions.skipMigrationGuard : false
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
    const latestRecords = new Map<string, JsonlRecord>()
    for (const record of records) {
      latestRecords.set(`${record.entityType}:${record.entityId}`, record)
    }
    for (const [key, record] of latestRecords.entries()) {
      index.latestByEntityKey[key] = record.revision
      if (record.deleted) continue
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

  let migrationGuardChecked = false
  function ensureMigrationsApplied(records: JsonlRecord[]) {
    if (skipMigrationGuard || migrationGuardChecked) return

    const migrationsDir = join(process.cwd(), "src/data/migrations")
    if (!existsSync(migrationsDir)) {
      migrationGuardChecked = true
      return
    }

    const registeredIds = readdirSync(migrationsDir)
      .filter((f) => /^\d{14}_[a-z0-9_]+\.ts$/.test(f))
      .map((f) => f.replace(/\.ts$/, ""))
      .sort()

    if (registeredIds.length === 0) {
      migrationGuardChecked = true
      return
    }

    const migrationRecords = records.filter((r) => r.entityType === "migration")
    const pending = registeredIds.filter((id) => {
      const history = migrationRecords
        .filter((r) => r.entityId === id)
        .sort((a, b) => b.revision - a.revision)
      const latest = history[0]
      return !latest || (latest.payload as MigrationRecordPayload).direction !== "up"
    })

    if (pending.length > 0) {
      throw new MigrationsPendingError(pending)
    }

    migrationGuardChecked = true
  }

  function readRecords(): JsonlRecord[] {
    const records = readRawRecords()
    if (records.length > 0) {
      ensureMigrationsApplied(records)
    }
    return records
  }

  function currentRevision(records: JsonlRecord[], entityType: EntityType, entityId: string) {
    const key = `${entityType}:${entityId}`
    return records.filter((record) => `${record.entityType}:${record.entityId}` === key).length + 1
  }

  function appendRecord(input: Parameters<PersistenceAdapter["appendRecord"]>[0]): JsonlRecord {
    if (input.entityType === "migration" && !input.internal) {
      throw new Error("Cannot append migration records directly. Use the migration runner.")
    }

    ensureDataDir()
    const records = readRecords()
    const record: JsonlRecord = {
      entityType: input.entityType,
      entityId: input.entityId,
      revision: input.revision ?? currentRevision(records, input.entityType, input.entityId),
      timestamp: input.timestamp ?? new Date().toISOString(),
      payload: input.payload,
      deleted: input.deleted,
    }
    appendFileSync(recordsPath, `${JSON.stringify(record)}\n`)

    const index = readIndex()
    index.updatedAt = new Date().toISOString()
    index.latestByEntityKey[`${record.entityType}:${record.entityId}`] = record.revision
    if (!index.entityIdsByType[record.entityType]) {
      index.entityIdsByType[record.entityType] = []
    }
    const ids = index.entityIdsByType[record.entityType]
    if (record.deleted) {
      index.entityIdsByType[record.entityType] = ids.filter((id) => id !== record.entityId)
    } else if (!ids.includes(record.entityId)) {
      ids.push(record.entityId)
    }
    writeIndex(index)
    return record
  }

  function ensureSeeded(seed: () => void, force = false) {
    ensureDataDir()
    if (force || !existsSync(recordsPath) || readFileSync(recordsPath, "utf8").trim() === "") {
      seed()
    }
  }


  return {
    readRecords,
    appendRecord,
    rewriteStore,
    ensureSeeded,
  }
}
