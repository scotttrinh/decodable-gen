import type { PersistenceAdapter } from "@/data/adapters/types"
import { createRecordRepository } from "@/data/adapters/jsonl/repository"
import {
  backfillAssetProjectVersionWorldId,
  backfillWorldId,
} from "@/data/adapters/jsonl/migrations"
import type { Repository } from "@/data/repository"
import {
  assetProjectSchema,
  assetProjectVersionSchema,
  type AssetProject,
  type AssetProjectVersion,
} from "@/modules/asset/types"

export type AssetProjectRepository = Repository<AssetProject>
export type AssetProjectVersionRepository = Repository<AssetProjectVersion>

export function createAssetProjectRepository(adapter: PersistenceAdapter): AssetProjectRepository {
  return createRecordRepository<AssetProject>(
    adapter,
    "assetProject",
    assetProjectSchema,
    backfillWorldId,
  )
}

export function createAssetProjectVersionRepository(
  adapter: PersistenceAdapter,
): AssetProjectVersionRepository {
  return createRecordRepository<AssetProjectVersion>(
    adapter,
    "assetProjectVersion",
    assetProjectVersionSchema,
    backfillAssetProjectVersionWorldId,
  )
}
