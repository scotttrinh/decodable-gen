import fs from "node:fs"
import path from "node:path"
import { createJsonlAdapter } from "@/data/adapters/jsonl/adapter"
import { resolveJsonlPaths } from "@/data/adapters/jsonl/paths"
import type { JsonlRecord } from "@/data/adapters/types"
import type { Migration, MigrationRecordPayload, MigrationStatus } from "./types"
import { getRegisteredMigrations } from "./index"

export class MigrationRunner {
  private rootDir?: string

  constructor(rootDir?: string) {
    this.rootDir = rootDir
  }

  private getAdapter() {
    return createJsonlAdapter({ rootDir: this.rootDir, skipMigrationGuard: true })
  }

  async status(): Promise<MigrationStatus[]> {
    const migrations = await getRegisteredMigrations()
    const adapter = this.getAdapter()
    const records = adapter.readRecords()
    
    const migrationRecords = records.filter(r => r.entityType === "migration")
    
    return migrations.map(m => {
      const history = migrationRecords
        .filter(r => r.entityId === m.id)
        .sort((a, b) => b.revision - a.revision)
      
      const latest = history[0]
      const applied = latest ? (latest.payload as MigrationRecordPayload).direction === "up" : false
      
      return {
        id: m.id,
        applied,
        appliedAt: applied ? latest.timestamp : null
      }
    })
  }

  async up(options: { to?: string } = {}): Promise<void> {
    const statuses = await this.status()
    const migrations = await getRegisteredMigrations()
    
    const pending = statuses.filter(s => !s.applied)
    if (pending.length === 0) {
      console.log("No pending migrations.")
      return
    }

    let toApply = pending
    if (options.to) {
      const toIndex = pending.findIndex(s => s.id === options.to)
      if (toIndex === -1) {
        if (statuses.find(s => s.id === options.to && s.applied)) {
          console.log(`Migration ${options.to} is already applied.`)
          return
        }
        throw new Error(`Target migration ${options.to} not found in pending migrations.`)
      }
      toApply = pending.slice(0, toIndex + 1)
    }

    this.backup("up")

    for (const status of toApply) {
      const migration = migrations.find(m => m.id === status.id)!
      console.log(`Applying migration: ${migration.id} - ${migration.description}`)
      
      const adapter = this.getAdapter()
      const records = adapter.readRecords()
      const updatedRecords = migration.up(records)
      
      const migrationRecord: JsonlRecord = {
        entityType: "migration",
        entityId: migration.id,
        revision: this.getNextRevision(records, "migration", migration.id),
        timestamp: new Date().toISOString(),
        payload: { direction: "up" } as MigrationRecordPayload
      }
      
      adapter.rewriteStore([...updatedRecords, migrationRecord])
    }
  }

  async down(options: { steps?: number } = {}): Promise<void> {
    const statuses = await this.status()
    const migrations = await getRegisteredMigrations()
    
    const applied = statuses.filter(s => s.applied).reverse()
    if (applied.length === 0) {
      console.log("No migrations to roll back.")
      return
    }

    const steps = options.steps ?? 1
    const toRollback = applied.slice(0, steps)

    this.backup("down")

    for (const status of toRollback) {
      const migration = migrations.find(m => m.id === status.id)!
      console.log(`Rolling back migration: ${migration.id}`)
      
      const adapter = this.getAdapter()
      const records = adapter.readRecords()
      const updatedRecords = migration.down(records)
      
      const migrationRecord: JsonlRecord = {
        entityType: "migration",
        entityId: migration.id,
        revision: this.getNextRevision(records, "migration", migration.id),
        timestamp: new Date().toISOString(),
        payload: { direction: "down" } as MigrationRecordPayload
      }
      
      adapter.rewriteStore([...updatedRecords, migrationRecord])
    }
  }

  private backup(direction: string) {
    const { recordsPath, indexPath } = resolveJsonlPaths(this.rootDir)
    const dataDir = path.dirname(recordsPath)
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
    const backupDir = path.join(dataDir, "backups", `${timestamp}-${direction}`)
    
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true })
    }

    if (fs.existsSync(recordsPath)) {
      fs.cpSync(recordsPath, path.join(backupDir, "records.jsonl"))
    }
    if (fs.existsSync(indexPath)) {
      fs.cpSync(indexPath, path.join(backupDir, "index.json"))
    }
    console.log(`Backup created at ${backupDir}`)
  }

  private getNextRevision(records: JsonlRecord[], type: string, id: string): number {
    const key = `${type}:${id}`
    const matching = records.filter(r => `${r.entityType}:${r.entityId}` === key)
    return matching.length + 1
  }
}
