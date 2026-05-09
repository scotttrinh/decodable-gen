import type { PersistenceAdapter } from "@/data/adapters/types"
import { createRecordRepository } from "@/data/adapters/jsonl/repository"
import type { Repository } from "@/data/repository"
import { styleSchema, type Style } from "@/modules/style/types"

export type StyleRepository = Repository<Style>

export function createStyleRepository(adapter: PersistenceAdapter): StyleRepository {
  return createRecordRepository<Style>(adapter, "style", styleSchema)
}
