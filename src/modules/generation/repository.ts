import type { PersistenceAdapter } from "@/data/adapters/types"
import { createRecordRepository } from "@/data/adapters/jsonl/repository"
import type { Repository } from "@/data/repository"
import {
  generationJobSchema,
  illustrationSchema,
  type GenerationJob,
  type Illustration,
} from "@/modules/generation/types"

export type IllustrationRepository = Repository<Illustration>
export type GenerationJobRepository = Repository<GenerationJob>

export function createIllustrationRepository(adapter: PersistenceAdapter): IllustrationRepository {
  return createRecordRepository<Illustration>(adapter, "illustration", illustrationSchema)
}

export function createGenerationJobRepository(adapter: PersistenceAdapter): GenerationJobRepository {
  return createRecordRepository<GenerationJob>(adapter, "generationJob", generationJobSchema)
}
