import type { PersistenceAdapter } from "@/data/adapters/types"
import { createRecordRepository } from "@/data/adapters/jsonl/repository"
import type { Repository } from "@/data/repository"
import {
  creationCommandSchema,
  creationEventSchema,
  type CreationCommand,
  type CreationEvent,
} from "@/modules/creation/types"

export type CreationCommandRepository = Repository<CreationCommand>
export type CreationEventRepository = Repository<CreationEvent>

export function createCreationCommandRepository(adapter: PersistenceAdapter): CreationCommandRepository {
  return createRecordRepository<CreationCommand>(adapter, "creationCommand", creationCommandSchema)
}

export function createCreationEventRepository(adapter: PersistenceAdapter): CreationEventRepository {
  return createRecordRepository<CreationEvent>(adapter, "creationEvent", creationEventSchema)
}
