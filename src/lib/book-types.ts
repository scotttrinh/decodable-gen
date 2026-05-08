import { z } from "zod"

import {
  assetProjectKindSchema,
  assetProjectSchema,
  assetProjectVersionSchema,
} from "@/lib/asset-project"

export const bookStatusValues = [
  "draft",
  "review",
  "release-candidate",
  "published",
] as const

export const generationStepValues = [
  "spec",
  "outline",
  "characters",
  "settings",
  "pages",
  "illustrations",
  "finalize",
  "asset-sheet",
] as const

export const exportFormatValues = ["web", "pdf"] as const

export const readingLevelValues = ["pre-reader", "level-1", "level-2"] as const

export const bookStatusSchema = z.enum(bookStatusValues)
export const generationStepSchema = z.enum(generationStepValues)
export const exportFormatSchema = z.enum(exportFormatValues)
export const readingLevelSchema = z.enum(readingLevelValues)
export const assetKindSchema = assetProjectKindSchema

const isoTimestampSchema = z.string().datetime()

export const worldSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  tagline: z.string().optional(),
  genre: z.string().optional(),
  audience: z.string().optional(),
  styleGuide: z.string().optional(),
  canonNotes: z.string().optional(),
  coverImageUrl: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const assetReferenceSchema = z.object({
  id: z.string(),
  kind: assetKindSchema,
  name: z.string(),
})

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
    chapters: z.array(z.object({
      id: z.string(),
      bookId: z.string(),
      title: z.string(),
      summary: z.string(),
      order: z.number().int(),
      pageIds: z.array(z.string()),
      updatedAt: isoTimestampSchema,
    })),
    pages: z.array(z.object({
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
    })),
    characters: z.array(z.object({
      id: z.string(),
      bookId: z.string(),
      worldId: z.string(),
      scope: z.enum(["book", "global"]),
      name: z.string(),
      role: z.string(),
      description: z.string(),
      visualNotes: z.string(),
      continuityNotes: z.string(),
      referenceImageUrl: z.string().optional(),
      updatedAt: isoTimestampSchema,
    })),
    settings: z.array(z.object({
      id: z.string(),
      bookId: z.string(),
      worldId: z.string(),
      scope: z.enum(["book", "global"]),
      name: z.string(),
      description: z.string(),
      sensoryNotes: z.string(),
      referenceImageUrl: z.string().optional(),
      updatedAt: isoTimestampSchema,
    })),
  }),
  createdAt: isoTimestampSchema,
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

export const characterSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  worldId: z.string(),
  scope: z.enum(["book", "global"]),
  name: z.string(),
  role: z.string(),
  description: z.string(),
  visualNotes: z.string(),
  continuityNotes: z.string(),
  referenceImageUrl: z.string().optional(),
  updatedAt: isoTimestampSchema,
})

export const settingSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  worldId: z.string(),
  scope: z.enum(["book", "global"]),
  name: z.string(),
  description: z.string(),
  sensoryNotes: z.string(),
  referenceImageUrl: z.string().optional(),
  updatedAt: isoTimestampSchema,
})

export const illustrationSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  pageId: z.string(),
  prompt: z.string(),
  assetUrl: z.string().optional(),
  status: z.enum(["queued", "generated"]),
  updatedAt: isoTimestampSchema,
})

export const generationJobSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  step: generationStepSchema,
  model: z.string(),
  prompt: z.string(),
  parameters: z.record(z.string(), z.unknown()),
  output: z.unknown(),
  status: z.enum(["queued", "running", "complete", "failed"]),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const workspaceSchema = z.object({
  worlds: z.array(worldSchema),
  books: z.array(bookSchema),
  drafts: z.array(draftSchema),
  versions: z.array(versionSchema),
  assetProjects: z.array(assetProjectSchema),
  assetProjectVersions: z.array(assetProjectVersionSchema),
  chapters: z.array(chapterSchema),
  pages: z.array(pageSchema),
  characters: z.array(characterSchema),
  settings: z.array(settingSchema),
  illustrations: z.array(illustrationSchema),
  generationJobs: z.array(generationJobSchema),
})

export type Book = z.infer<typeof bookSchema>
export type Draft = z.infer<typeof draftSchema>
export type Version = z.infer<typeof versionSchema>
export type Chapter = z.infer<typeof chapterSchema>
export type Page = z.infer<typeof pageSchema>
export type Character = z.infer<typeof characterSchema>
export type Setting = z.infer<typeof settingSchema>
export type Illustration = z.infer<typeof illustrationSchema>
export type GenerationJob = z.infer<typeof generationJobSchema>
export type Workspace = z.infer<typeof workspaceSchema>
export type World = z.infer<typeof worldSchema>
export type BookStatus = z.infer<typeof bookStatusSchema>
export type GenerationStep = z.infer<typeof generationStepSchema>
export type ReadingLevel = z.infer<typeof readingLevelSchema>
export type AssetKind = z.infer<typeof assetKindSchema>
export type AssetProjectRecord = z.infer<typeof assetProjectSchema>
export type AssetProjectVersionRecord = z.infer<typeof assetProjectVersionSchema>

export type BookSnapshot = {
  world: World
  book: Book
  draft: Draft
  chapters: Chapter[]
  pages: Page[]
  characters: Character[]
  settings: Setting[]
}

export type BookWorkspace = Workspace & {
  selectedBookId: string
  selectedBook?: Book
  selectedDraft?: Draft
  selectedWorldId: string
  selectedWorld?: World
}

export const defaultExportFormats: Draft["exportFormats"] = ["web", "pdf"]
