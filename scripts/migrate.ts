import { MigrationRunner } from "../src/data/migrations/runner"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

async function main() {
  const args = process.argv.slice(2)
  const command = args[0]
  const runner = new MigrationRunner()

  try {
    switch (command) {
      case "status": {
        const statuses = await runner.status()
        if (statuses.length === 0) {
          console.log("No migrations found.")
        } else {
          console.table(
            statuses.map((s) => ({
              ID: s.id,
              Applied: s.applied ? "✅" : "❌",
              "Applied At": s.appliedAt || "-",
            })),
          )
        }
        break
      }
      case "up": {
        const toArg = args.indexOf("--to")
        const to = toArg !== -1 ? args[toArg + 1] : undefined
        await runner.up({ to })
        console.log("Migration 'up' complete.")
        break
      }
      case "down": {
        const stepsArg = args.indexOf("--steps")
        const steps = stepsArg !== -1 ? parseInt(args[stepsArg + 1], 10) : 1
        await runner.down({ steps })
        console.log("Migration 'down' complete.")
        break
      }
      case "create": {
        const slug = args[1]
        if (!slug) {
          console.error("Usage: pnpm run migrate:create <slug>")
          process.exit(1)
        }
        const timestamp = new Date()
          .toISOString()
          .replace(/[-T:Z.]/g, "")
          .slice(0, 14)
        const id = `${timestamp}_${slug}`
        const fileName = `${id}.ts`
        const filePath = path.join(__dirname, "..", "src", "data", "migrations", fileName)

        const content = `import type { JsonlRecord } from "@/data/adapters/types"
import type { Migration } from "./types"

export const migration: Migration = {
  id: "${id}",
  description: "${slug.replace(/_/g, " ")}",
  up(records: JsonlRecord[]) {
    // TODO: implement
    return records
  },
  down(records: JsonlRecord[]) {
    // TODO: implement
    return records
  },
}
`
        fs.writeFileSync(filePath, content)
        console.log(`Created migration: ${filePath}`)
        break
      }
      default:
        console.log("Usage: migrate <status|up|down|create> [args]")
        process.exit(1)
    }
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

void main()
