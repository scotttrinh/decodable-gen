import type { PersistenceAdapter } from "@/data/adapters/types"
import { createRecordRepository } from "@/data/adapters/jsonl/repository"
import { backfillWorldId } from "@/data/adapters/jsonl/migrations"
import type { Repository } from "@/data/repository"
import {
  characterSchema,
  imageGenerationSchema,
  settingSchema,
  type Character,
  type ImageGeneration,
  type Setting,
} from "@/modules/canon/types"

export type CharacterRepository = Repository<Character>
export type SettingRepository = Repository<Setting>
export type ImageGenerationRepository = Repository<ImageGeneration>

export function createCharacterRepository(adapter: PersistenceAdapter): CharacterRepository {
  return createRecordRepository<Character>(adapter, "character", characterSchema, backfillWorldId)
}

export function createSettingRepository(adapter: PersistenceAdapter): SettingRepository {
  return createRecordRepository<Setting>(adapter, "setting", settingSchema, backfillWorldId)
}

export function createImageGenerationRepository(adapter: PersistenceAdapter): ImageGenerationRepository {
  return createRecordRepository<ImageGeneration>(
    adapter,
    "imageGeneration",
    imageGenerationSchema,
    backfillWorldId,
  )
}
