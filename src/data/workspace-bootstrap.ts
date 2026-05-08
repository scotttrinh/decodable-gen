import { createJsonlAdapter } from "@/data/adapters/jsonl/adapter"
import { createWorkspace, type Workspace } from "@/modules/workspace/facade"

let cached: Workspace | undefined
let cachedCwd: string | undefined

export function getWorkspace(): Workspace {
  const cwd = process.cwd()
  if (!cached || cachedCwd !== cwd) {
    cached = createWorkspace(createJsonlAdapter(cwd))
    cachedCwd = cwd
  }
  return cached
}

export { createWorkspace }
