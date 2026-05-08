import { join } from "node:path"

export function resolveJsonlPaths(rootDir?: string) {
  const dataDir = join(rootDir ?? process.cwd(), ".data")
  return {
    dataDir,
    recordsPath: join(dataDir, "records.jsonl"),
    indexPath: join(dataDir, "index.json"),
  }
}
