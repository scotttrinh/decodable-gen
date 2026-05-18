import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import type { Migration } from "./types"

// We use dynamic imports, so we need to be careful with paths
const __dirname = path.dirname(fileURLToPath(import.meta.url))

export async function getRegisteredMigrations(): Promise<Migration[]> {
  if (!fs.existsSync(__dirname)) return []

  const files = fs.readdirSync(__dirname)
  const migrationFiles = files
    .filter(f => /^\d{14}_[a-z0-9_]+\.ts$/.test(f))
    .sort()

  const migrations: Migration[] = []

  for (const file of migrationFiles) {
    const filePath = path.join(__dirname, file)
    // tsx allows importing .ts files directly
    const migrationModule = await import(filePath)
    const migration = migrationModule.migration as Migration

    if (!migration) {
      throw new Error(`Migration file ${file} does not export a 'migration' object.`)
    }

    const idFromFile = file.replace(/\.ts$/, "")
    if (migration.id !== idFromFile) {
      throw new Error(`Migration ID mismatch in ${file}: expected ${idFromFile}, got ${migration.id}`)
    }

    migrations.push(migration)
  }

  return migrations
}
