"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import {
  generationStepSchema,
  readingLevelSchema,
} from "@/lib/book-types"
import {
  assetLayoutSpecSchema,
  assetProjectKindSchema,
  getAssetProjectImageOutput,
  assetProjectOutputSchema,
  createAssetProject,
} from "@/lib/asset-project"
import {
  getWorkspaceView,
  createAssetProjectVersion,
  createBook,
  createCharacter,
  createSetting,
  createWorld,
  getAssetProjectSnapshot,
  lockAssetProjectVersion,
  restoreAssetProjectVersion,
  updateCharacterRecord,
  updateAssetProjectRecord,
  updateWorldRecord,
  updateBook,
  updateSettingRecord,
  upsertAssetProject,
  createVersionFromDraft,
  getBookSnapshot,
  lockVersion,
  restoreVersion,
  updateBookTitle,
  updateDraftNotes,
  updatePageRecord,
  updateReadingMetadata,
} from "@/lib/store"
import { runAssetProjectGeneration, runGenerationStep } from "@/lib/generation"

const bookFormSchema = z.object({
  bookId: z.string(),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  summary: z.string().min(1),
  readingLevel: readingLevelSchema,
  phonicsFocus: z.string(),
  vocabularyFocus: z.string(),
  targetPageCount: z.coerce.number().int().min(4),
  notes: z.string(),
  outline: z.string(),
  illustrationNotes: z.string(),
})

const bookCreateSchema = z.object({
  title: z.string().optional(),
  worldId: z.string().optional(),
})

const worldCreateSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
})

const worldFormSchema = z.object({
  worldId: z.string(),
  name: z.string().min(1),
  description: z.string(),
  tagline: z.string(),
  genre: z.string(),
  audience: z.string(),
  styleGuide: z.string(),
  canonNotes: z.string(),
  coverImageUrl: z.string(),
})

const pageFormSchema = z.object({
  bookId: z.string(),
  pageId: z.string(),
  title: z.string().min(1),
  text: z.string().min(1),
  illustrationPrompt: z.string().min(1),
  phonics: z.string(),
  vocabulary: z.string(),
  characterIds: z.array(z.string()),
  settingIds: z.array(z.string()),
})

const assetProjectFormSchema = z.object({
  projectId: z.string(),
  name: z.string().min(1),
  description: z.string(),
  styleGuide: z.string().min(1),
  layoutSpec: assetLayoutSpecSchema,
  continuityNotes: z.string(),
  prompt: z.string().min(1),
  generatedOutput: assetProjectOutputSchema,
})

const assetProjectCreateSchema = z.object({
  bookId: z.string(),
  worldId: z.string(),
  assetId: z.string().optional(),
  kind: assetProjectKindSchema,
  description: z.string().optional(),
})

const assetProjectVersionSchema = z.object({
  projectId: z.string(),
  label: z.string().min(1),
})

const assetProjectGenerationSchema = z.object({
  projectId: z.string(),
  name: z.string().min(1),
  description: z.string(),
  styleGuide: z.string().min(1),
  continuityNotes: z.string(),
  prompt: z.string().min(1),
  mode: z.enum(["generate", "adjust"]).default("generate"),
  adjustments: z.string().optional(),
})

function splitList(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export async function saveBookDraftAction(formData: unknown) {
  const parsed = bookFormSchema.parse(formData)
  const snapshot = getBookSnapshot(parsed.bookId)
  updateBookTitle(parsed.bookId, parsed.title, parsed.subtitle, parsed.summary)
  updateReadingMetadata(
    parsed.bookId,
    parsed.readingLevel,
    splitList(parsed.phonicsFocus),
    splitList(parsed.vocabularyFocus),
    parsed.targetPageCount,
  )
  updateDraftNotes(
    parsed.bookId,
    parsed.notes,
    splitList(parsed.outline),
    splitList(parsed.illustrationNotes),
    ["web", "pdf"],
  )
  updateBook(parsed.bookId, (book) => ({
    ...book,
    status: "draft",
    updatedAt: new Date().toISOString(),
  }))
  revalidatePath("/")
  revalidatePath("/books")
  if (snapshot) {
    revalidatePath(`/worlds/${snapshot.book.worldId}`)
    revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  }
  revalidatePath(`/books/${parsed.bookId}`)
  revalidatePath(`/books/${parsed.bookId}/reader`)
  return { ok: true }
}

export async function savePageAction(formData: unknown) {
  const parsed = pageFormSchema.parse(formData)
  const snapshot = getBookSnapshot(parsed.bookId)
  updatePageRecord(parsed.bookId, parsed.pageId, {
    title: parsed.title,
    text: parsed.text,
    illustrationPrompt: parsed.illustrationPrompt,
    phonics: splitList(parsed.phonics),
    vocabulary: splitList(parsed.vocabulary),
    characterIds: parsed.characterIds,
    settingIds: parsed.settingIds,
  })
  updateBook(parsed.bookId, (book) => ({
    ...book,
    status: "draft",
    updatedAt: new Date().toISOString(),
  }))
  revalidatePath("/")
  revalidatePath("/books")
  if (snapshot) {
    revalidatePath(`/worlds/${snapshot.book.worldId}`)
    revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  }
  revalidatePath(`/books/${parsed.bookId}`)
  revalidatePath(`/books/${parsed.bookId}/reader`)
  return { ok: true }
}

export async function createBookAction(input: unknown) {
  const parsed = bookCreateSchema.parse(input ?? {})
  const book = createBook({
    title: parsed.title,
    worldId: parsed.worldId,
  })
  revalidatePath("/")
  revalidatePath("/books")
  if (book.worldId) {
    revalidatePath(`/worlds/${book.worldId}`)
    revalidatePath(`/worlds/${book.worldId}/assets`)
  }
  return book
}

export async function createWorldAction(input: unknown) {
  const parsed = worldCreateSchema.parse(input ?? {})
  const world = createWorld({
    name: parsed.name,
    description: parsed.description,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  return world
}

export async function saveWorldAction(formData: unknown) {
  const parsed = worldFormSchema.parse(formData)
  updateWorldRecord(parsed.worldId, {
    name: parsed.name,
    description: parsed.description,
    tagline: parsed.tagline || undefined,
    genre: parsed.genre || undefined,
    audience: parsed.audience || undefined,
    styleGuide: parsed.styleGuide || undefined,
    canonNotes: parsed.canonNotes || undefined,
    coverImageUrl: parsed.coverImageUrl || undefined,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${parsed.worldId}`)
  revalidatePath(`/worlds/${parsed.worldId}/assets`)
  return { ok: true }
}

export async function createCharacterAction(input: { worldId: string; bookId?: string; name?: string; description?: string }) {
  const workspace = getWorkspaceView(input.bookId)
  const bookId =
    input.bookId ??
    workspace.books.find((entry) => entry.worldId === input.worldId)?.id ??
    workspace.selectedBookId ??
    ""
  if (!bookId) throw new Error("Create a book in this world before adding characters")
  const character = createCharacter({
    worldId: input.worldId,
    bookId,
    name: input.name,
    description: input.description,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${input.worldId}`)
  revalidatePath(`/worlds/${input.worldId}/assets`)
  return character
}

export async function createSettingAction(input: { worldId: string; bookId?: string; name?: string; description?: string }) {
  const workspace = getWorkspaceView(input.bookId)
  const bookId =
    input.bookId ??
    workspace.books.find((entry) => entry.worldId === input.worldId)?.id ??
    workspace.selectedBookId ??
    ""
  if (!bookId) throw new Error("Create a book in this world before adding settings")
  const setting = createSetting({
    worldId: input.worldId,
    bookId,
    name: input.name,
    description: input.description,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${input.worldId}`)
  revalidatePath(`/worlds/${input.worldId}/assets`)
  return setting
}

export async function createAssetProjectAction(input: unknown) {
  const parsed = assetProjectCreateSchema.parse(input)
  const project = createAssetProject({
    bookId: parsed.bookId,
    worldId: parsed.worldId,
    assetId: parsed.assetId,
    kind: parsed.kind,
    description: parsed.description ?? "",
  })
  upsertAssetProject(project)
  revalidatePath("/")
  revalidatePath("/assets")
  revalidatePath(`/worlds/${parsed.worldId}`)
  revalidatePath(`/worlds/${parsed.worldId}/assets`)
  return project
}

export async function saveAssetProjectAction(formData: unknown) {
  const parsed = assetProjectFormSchema.parse(formData)
  updateAssetProjectRecord(parsed.projectId, {
    name: parsed.name,
    description: parsed.description,
    styleGuide: parsed.styleGuide,
    layoutSpec: parsed.layoutSpec,
    continuityNotes: parsed.continuityNotes,
    prompt: parsed.prompt,
    generatedOutput: parsed.generatedOutput,
    status: "draft",
  })
  revalidatePath("/")
  revalidatePath("/assets")
  revalidatePath(`/worlds/${snapshot.project.worldId}`)
  revalidatePath(`/worlds/${snapshot.project.worldId}/assets`)
  return { ok: true }
}

export async function createAssetProjectVersionAction(input: unknown) {
  const parsed = assetProjectVersionSchema.parse(input)
  const version = createAssetProjectVersion(parsed.projectId, parsed.label)
  revalidatePath("/")
  revalidatePath("/assets")
  return version
}

export async function restoreAssetProjectVersionAction(input: { versionId: string }) {
  const restored = restoreAssetProjectVersion(input.versionId)
  revalidatePath("/")
  revalidatePath("/assets")
  return restored
}

export async function lockAssetProjectVersionAction(input: { versionId: string; locked: boolean }) {
  const version = lockAssetProjectVersion(input.versionId, input.locked)
  revalidatePath("/")
  revalidatePath("/assets")
  return version
}

export async function generateAssetProjectAction(input: unknown) {
  const parsed = assetProjectGenerationSchema.parse(input)
  const snapshot = getAssetProjectSnapshot(parsed.projectId)
  if (!snapshot) throw new Error("Asset project not found")

  const currentProject = updateAssetProjectRecord(parsed.projectId, {
    name: parsed.name,
    description: parsed.description,
    styleGuide: parsed.styleGuide,
    continuityNotes: parsed.continuityNotes,
    prompt: parsed.prompt,
    generatedOutput: {
      ...getAssetProjectImageOutput(snapshot.project),
      kind: snapshot.project.kind,
      prompt: parsed.prompt,
      tweaks: parsed.adjustments?.trim() ?? "",
    },
  })

  const result = await runAssetProjectGeneration(currentProject, {
    mode: parsed.mode,
    adjustments: parsed.adjustments,
  })
  revalidatePath("/")
  revalidatePath("/assets")
  return result
}

export async function linkAssetProjectImageAction(input: { projectId: string }) {
  const snapshot = getAssetProjectSnapshot(input.projectId)
  if (!snapshot) throw new Error("Asset project not found")

  const output = snapshot.project.generatedOutput
  if (!("imageUrl" in output) || !output.imageUrl) {
    throw new Error("Generate an image before linking it to the character or setting")
  }

  const workspace = getWorkspaceView(snapshot.project.bookId)
  const worldId = snapshot.project.worldId
  const assetName = snapshot.project.name.trim().toLowerCase()
  const assetId = snapshot.project.assetId

  if (snapshot.project.kind === "character") {
    const character =
      workspace.characters.find((entry) => entry.id === assetId) ??
      workspace.characters.find(
        (entry) => entry.worldId === worldId && entry.name.trim().toLowerCase() === assetName,
      )
    if (!character) throw new Error("Matching character not found")
    if (character.id !== assetId) {
      updateAssetProjectRecord(snapshot.project.id, { assetId: character.id })
    }
    updateCharacterRecord(snapshot.project.bookId, character.id, {
      referenceImageUrl: output.imageUrl,
    })
  } else {
    const setting =
      workspace.settings.find((entry) => entry.id === assetId) ??
      workspace.settings.find(
        (entry) => entry.worldId === worldId && entry.name.trim().toLowerCase() === assetName,
      )
    if (!setting) throw new Error("Matching setting not found")
    if (setting.id !== assetId) {
      updateAssetProjectRecord(snapshot.project.id, { assetId: setting.id })
    }
    updateSettingRecord(snapshot.project.bookId, setting.id, {
      referenceImageUrl: output.imageUrl,
    })
  }

  revalidatePath("/")
  revalidatePath("/assets")
  revalidatePath(`/worlds/${worldId}`)
  revalidatePath(`/worlds/${worldId}/assets`)
  revalidatePath(`/books/${snapshot.project.bookId}`)
  return { ok: true, imageUrl: output.imageUrl }
}

export async function createVersionAction(input: { bookId: string; label: string }) {
  const version = createVersionFromDraft(input.bookId, input.label)
  const snapshot = getBookSnapshot(input.bookId)
  revalidatePath("/")
  revalidatePath("/books")
  if (snapshot) {
    revalidatePath(`/worlds/${snapshot.book.worldId}`)
    revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  }
  revalidatePath(`/books/${input.bookId}`)
  revalidatePath(`/books/${input.bookId}/reader`)
  return version
}

export async function restoreVersionAction(input: { versionId: string }) {
  const restored = restoreVersion(input.versionId)
  const snapshot = getBookSnapshot(restored.bookId)
  revalidatePath("/")
  revalidatePath("/books")
  if (snapshot) {
    revalidatePath(`/worlds/${snapshot.book.worldId}`)
    revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  }
  revalidatePath(`/books/${restored.bookId}`)
  revalidatePath(`/books/${restored.bookId}/reader`)
  return restored
}

export async function lockVersionAction(input: { versionId: string; locked: boolean }) {
  const version = lockVersion(input.versionId, input.locked)
  const snapshot = getBookSnapshot(version.bookId)
  revalidatePath("/")
  revalidatePath("/books")
  if (snapshot) {
    revalidatePath(`/worlds/${snapshot.book.worldId}`)
    revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  }
  revalidatePath(`/books/${version.bookId}`)
  revalidatePath(`/books/${version.bookId}/reader`)
  return version
}

export async function generateStepAction(input: { bookId: string; step: z.infer<typeof generationStepSchema> }) {
  const snapshot = getBookSnapshot(input.bookId)
  if (!snapshot) throw new Error("Book not found")
  const result = await runGenerationStep(snapshot, input.step)
  revalidatePath("/")
  revalidatePath("/books")
  revalidatePath(`/worlds/${snapshot.book.worldId}`)
  revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  revalidatePath(`/books/${input.bookId}`)
  revalidatePath(`/books/${input.bookId}/reader`)
  return result
}
