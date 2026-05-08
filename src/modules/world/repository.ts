import type { PersistenceAdapter } from "@/data/adapters/types"
import { createRecordRepository } from "@/data/adapters/jsonl/repository"
import type { Repository } from "@/data/repository"
import { worldSchema, type World } from "@/modules/world/types"

export type WorldRepository = Repository<World>

export function createWorldRepository(adapter: PersistenceAdapter): WorldRepository {
  return createRecordRepository<World>(adapter, "world", worldSchema)
}
