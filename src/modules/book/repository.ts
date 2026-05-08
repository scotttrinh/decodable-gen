import type { PersistenceAdapter } from "@/data/adapters/types"
import { createRecordRepository } from "@/data/adapters/jsonl/repository"
import {
  backfillVersionPayload,
  backfillWorldId,
} from "@/data/adapters/jsonl/migrations"
import type { Repository } from "@/data/repository"
import {
  bookSchema,
  chapterSchema,
  draftSchema,
  pageSchema,
  versionSchema,
  type Book,
  type Chapter,
  type Draft,
  type Page,
  type Version,
} from "@/modules/book/types"

export type BookRepository = Repository<Book>
export type DraftRepository = Repository<Draft>
export type ChapterRepository = Repository<Chapter>
export type PageRepository = Repository<Page>
export type VersionRepository = Repository<Version>

export function createBookRepository(adapter: PersistenceAdapter): BookRepository {
  return createRecordRepository<Book>(adapter, "book", bookSchema, backfillWorldId)
}

export function createDraftRepository(adapter: PersistenceAdapter): DraftRepository {
  return createRecordRepository<Draft>(adapter, "draft", draftSchema)
}

export function createChapterRepository(adapter: PersistenceAdapter): ChapterRepository {
  return createRecordRepository<Chapter>(adapter, "chapter", chapterSchema)
}

export function createPageRepository(adapter: PersistenceAdapter): PageRepository {
  return createRecordRepository<Page>(adapter, "page", pageSchema, backfillWorldId)
}

export function createVersionRepository(adapter: PersistenceAdapter): VersionRepository {
  return createRecordRepository<Version>(adapter, "version", versionSchema, backfillVersionPayload)
}
