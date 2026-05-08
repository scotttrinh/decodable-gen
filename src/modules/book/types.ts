import { z } from "zod"

import { worldSchema, type World } from "@/modules/world/types"
import { characterSchema, settingSchema, type Character, type Setting } from "@/modules/canon/types"

export const bookStatusValues = ["draft", "review", "release-candidate", "published"] as const
export const exportFormatValues = ["web", "pdf"] as const
export const readingLevelValues = ["pre-reader", "level-1", "level-2"] as const

export const bookStatusSchema = z.enum(bookStatusValues)
export const exportFormatSchema = z.enum(exportFormatValues)
export const readingLevelSchema = z.enum(readingLevelValues)

const isoTimestampSchema = z.string().datetime()

export const bookSchema = z.object({
  id: z.string(),
  worldId: z.string(),
  slug: z.string(),
  title: z.string(),
  subtitle: z.string(),
  summary: z.string(),
  readingLevel: readingLevelSchema,
  phonicsFocus: z.array(z.string()),
  vocabularyFocus: z.array(z.string()),
  targetPageCount: z.number().int().min(4),
  activeDraftId: z.string(),
  latestVersionId: z.string().optional(),
  status: bookStatusSchema.default("draft"),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const draftSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  outline: z.array(z.string()),
  pageOrder: z.array(z.string()),
  chapterOrder: z.array(z.string()),
  illustrationNotes: z.array(z.string()),
  exportFormats: z.array(exportFormatSchema),
  notes: z.string(),
  updatedAt: isoTimestampSchema,
})

export const chapterSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  title: z.string(),
  summary: z.string(),
  order: z.number().int(),
  pageIds: z.array(z.string()),
  updatedAt: isoTimestampSchema,
})

export const pageSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  worldId: z.string(),
  chapterId: z.string(),
  order: z.number().int(),
  title: z.string(),
  text: z.string(),
  phonics: z.array(z.string()),
  vocabulary: z.array(z.string()),
  illustrationPrompt: z.string(),
  characterIds: z.array(z.string()),
  settingIds: z.array(z.string()),
  updatedAt: isoTimestampSchema,
})

export const versionSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  label: z.string(),
  locked: z.boolean(),
  sourceDraftId: z.string(),
  snapshot: z.object({
    world: worldSchema,
    book: bookSchema,
    draft: draftSchema,
    chapters: z.array(chapterSchema),
    pages: z.array(pageSchema),
    characters: z.array(characterSchema),
    settings: z.array(settingSchema),
  }),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export type Book = z.infer<typeof bookSchema>
export type Draft = z.infer<typeof draftSchema>
export type Chapter = z.infer<typeof chapterSchema>
export type Page = z.infer<typeof pageSchema>
export type Version = z.infer<typeof versionSchema>
export type BookStatus = z.infer<typeof bookStatusSchema>
export type ReadingLevel = z.infer<typeof readingLevelSchema>

export type BookSnapshot = {
  world: World
  book: Book
  draft: Draft
  chapters: Chapter[]
  pages: Page[]
  characters: Character[]
  settings: Setting[]
}

export const defaultExportFormats: Draft["exportFormats"] = ["web", "pdf"]
