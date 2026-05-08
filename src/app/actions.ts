"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getWorkspace } from "@/data/workspace-bootstrap"
import {
  generationStepSchema,
} from "@/modules/generation/types"
import { readingLevelSchema } from "@/modules/book/types"
import {
  assetLayoutSpecSchema,
  assetProjectKindSchema,
  assetProjectOutputSchema,
} from "@/modules/asset/types"
import { getAssetProjectImageOutput } from "@/modules/asset/prompt"
import {
  createWorld,
  updateWorld,
} from "@/modules/world/service"
import {
  createBook,
  createVersionFromDraft,
  lockVersion,
  restoreVersion,
  updateBook,
  updateBookTitle,
  updateDraftNotes,
  updatePage,
  updateReadingMetadata,
} from "@/modules/book/service"
import {
  createCharacter,
  createSetting,
  updateCharacter,
  updateSetting,
} from "@/modules/canon/service"
import {
  createAssetProjectVersion,
  lockAssetProjectVersion,
  restoreAssetProjectVersion,
  saveAssetProject,
  updateAssetProject,
} from "@/modules/asset/service"
import { buildAssetProjectDraft } from "@/modules/asset/prompt"
import { runAssetProjectGeneration, runGenerationStep, runWizardPipeline } from "@/modules/generation/service"
import { resolveOgFocusPhonics } from "@/modules/book/og-focuses"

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
  const ws = getWorkspace()
  const parsed = bookFormSchema.parse(formData)
  const snapshot = ws.bookSnapshot(parsed.bookId)
  updateBookTitle(ws, parsed.bookId, parsed.title, parsed.subtitle, parsed.summary)
  updateReadingMetadata(
    ws,
    parsed.bookId,
    parsed.readingLevel,
    splitList(parsed.phonicsFocus),
    splitList(parsed.vocabularyFocus),
    parsed.targetPageCount,
  )
  updateDraftNotes(
    ws,
    parsed.bookId,
    parsed.notes,
    splitList(parsed.outline),
    splitList(parsed.illustrationNotes),
    ["web", "pdf"],
  )
  updateBook(ws, parsed.bookId, (book) => ({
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
  const ws = getWorkspace()
  const parsed = pageFormSchema.parse(formData)
  const snapshot = ws.bookSnapshot(parsed.bookId)
  updatePage(ws, parsed.bookId, parsed.pageId, {
    title: parsed.title,
    text: parsed.text,
    illustrationPrompt: parsed.illustrationPrompt,
    phonics: splitList(parsed.phonics),
    vocabulary: splitList(parsed.vocabulary),
    characterIds: parsed.characterIds,
    settingIds: parsed.settingIds,
  })
  updateBook(ws, parsed.bookId, (book) => ({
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

const wizardCreateSchema = z.object({
  worldId: z.string().optional(),
  newWorld: z
    .object({
      name: z.string().min(1),
      description: z.string().optional(),
      tagline: z.string().optional(),
    })
    .optional(),
  storyPrompt: z.string().min(1),
  title: z.string().optional(),
  readingLevel: readingLevelSchema,
  targetPageCount: z.coerce.number().int().min(4),
  ogFocusIds: z.array(z.string()).default([]),
  manualPhonics: z.array(z.string()).default([]),
  manualVocabulary: z.array(z.string()).default([]),
  characterIds: z.array(z.string()).default([]),
  settingIds: z.array(z.string()).default([]),
})

export async function createBookFromWizardAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = wizardCreateSchema.parse(input)

  let worldId = parsed.worldId
  if (!worldId && parsed.newWorld) {
    const world = createWorld(ws, {
      name: parsed.newWorld.name,
      description: parsed.newWorld.description,
    })
    if (parsed.newWorld.tagline) {
      updateWorld(ws, world.id, { tagline: parsed.newWorld.tagline })
    }
    worldId = world.id
  }
  if (!worldId) {
    throw new Error("Select an existing world or provide a new world name")
  }

  const phonicsFocus = Array.from(
    new Set([...resolveOgFocusPhonics(parsed.ogFocusIds), ...parsed.manualPhonics]),
  )
  const vocabularyFocus = Array.from(new Set(parsed.manualVocabulary))

  const book = createBook(ws, {
    worldId,
    title: parsed.title,
    readingLevel: parsed.readingLevel,
    targetPageCount: parsed.targetPageCount,
    phonicsFocus,
    vocabularyFocus,
  })

  await runWizardPipeline(ws, book.id, {
    storyPrompt: parsed.storyPrompt,
    characterIds: parsed.characterIds,
    settingIds: parsed.settingIds,
  })

  revalidatePath("/")
  revalidatePath("/books")
  revalidatePath(`/worlds/${worldId}`)
  revalidatePath(`/worlds/${worldId}/assets`)
  revalidatePath(`/books/${book.id}`)
  return { bookId: book.id }
}

export async function createWorldAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = worldCreateSchema.parse(input ?? {})
  const world = createWorld(ws, {
    name: parsed.name,
    description: parsed.description,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  return world
}

export async function saveWorldAction(formData: unknown) {
  const ws = getWorkspace()
  const parsed = worldFormSchema.parse(formData)
  updateWorld(ws, parsed.worldId, {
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

export async function createCharacterAction(input: {
  worldId: string
  bookId?: string
  name?: string
  description?: string
}) {
  const ws = getWorkspace()
  const view = ws.view(input.bookId)
  const bookId =
    input.bookId ??
    view.books.find((entry) => entry.worldId === input.worldId)?.id ??
    view.selectedBookId ??
    ""
  if (!bookId) throw new Error("Create a book in this world before adding characters")
  const character = createCharacter(ws, {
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

export async function createSettingAction(input: {
  worldId: string
  bookId?: string
  name?: string
  description?: string
}) {
  const ws = getWorkspace()
  const view = ws.view(input.bookId)
  const bookId =
    input.bookId ??
    view.books.find((entry) => entry.worldId === input.worldId)?.id ??
    view.selectedBookId ??
    ""
  if (!bookId) throw new Error("Create a book in this world before adding settings")
  const setting = createSetting(ws, {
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
  const ws = getWorkspace()
  const parsed = assetProjectCreateSchema.parse(input)
  const project = buildAssetProjectDraft({
    bookId: parsed.bookId,
    worldId: parsed.worldId,
    assetId: parsed.assetId,
    kind: parsed.kind,
    description: parsed.description ?? "",
  })
  saveAssetProject(ws, project)
  revalidatePath("/")
  revalidatePath("/assets")
  revalidatePath(`/worlds/${parsed.worldId}`)
  revalidatePath(`/worlds/${parsed.worldId}/assets`)
  return project
}

export async function saveAssetProjectAction(formData: unknown) {
  const ws = getWorkspace()
  const parsed = assetProjectFormSchema.parse(formData)
  const updated = updateAssetProject(ws, parsed.projectId, {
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
  revalidatePath(`/worlds/${updated.worldId}`)
  revalidatePath(`/worlds/${updated.worldId}/assets`)
  return { ok: true }
}

export async function createAssetProjectVersionAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = assetProjectVersionSchema.parse(input)
  const version = createAssetProjectVersion(ws, parsed.projectId, parsed.label)
  revalidatePath("/")
  revalidatePath("/assets")
  return version
}

export async function restoreAssetProjectVersionAction(input: { versionId: string }) {
  const ws = getWorkspace()
  const restored = restoreAssetProjectVersion(ws, input.versionId)
  revalidatePath("/")
  revalidatePath("/assets")
  return restored
}

export async function lockAssetProjectVersionAction(input: { versionId: string; locked: boolean }) {
  const ws = getWorkspace()
  const version = lockAssetProjectVersion(ws, input.versionId, input.locked)
  revalidatePath("/")
  revalidatePath("/assets")
  return version
}

export async function generateAssetProjectAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = assetProjectGenerationSchema.parse(input)
  const snapshot = ws.assetProjectSnapshot(parsed.projectId)
  if (!snapshot) throw new Error("Asset project not found")

  const currentProject = updateAssetProject(ws, parsed.projectId, {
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

  const result = await runAssetProjectGeneration(ws, currentProject, {
    mode: parsed.mode,
    adjustments: parsed.adjustments,
  })
  revalidatePath("/")
  revalidatePath("/assets")
  return result
}

export async function linkAssetProjectImageAction(input: { projectId: string }) {
  const ws = getWorkspace()
  const snapshot = ws.assetProjectSnapshot(input.projectId)
  if (!snapshot) throw new Error("Asset project not found")

  const output = snapshot.project.generatedOutput
  if (!("imageUrl" in output) || !output.imageUrl) {
    throw new Error("Generate an image before linking it to the character or setting")
  }

  const view = ws.view(snapshot.project.bookId)
  const worldId = snapshot.project.worldId
  const assetName = snapshot.project.name.trim().toLowerCase()
  const assetId = snapshot.project.assetId

  if (snapshot.project.kind === "character") {
    const character =
      view.characters.find((entry) => entry.id === assetId) ??
      view.characters.find(
        (entry) => entry.worldId === worldId && entry.name.trim().toLowerCase() === assetName,
      )
    if (!character) throw new Error("Matching character not found")
    if (character.id !== assetId) {
      updateAssetProject(ws, snapshot.project.id, { assetId: character.id })
    }
    updateCharacter(ws, snapshot.project.bookId, character.id, {
      referenceImageUrl: output.imageUrl,
    })
  } else {
    const setting =
      view.settings.find((entry) => entry.id === assetId) ??
      view.settings.find(
        (entry) => entry.worldId === worldId && entry.name.trim().toLowerCase() === assetName,
      )
    if (!setting) throw new Error("Matching setting not found")
    if (setting.id !== assetId) {
      updateAssetProject(ws, snapshot.project.id, { assetId: setting.id })
    }
    updateSetting(ws, snapshot.project.bookId, setting.id, {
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
  const ws = getWorkspace()
  const version = createVersionFromDraft(ws, input.bookId, input.label)
  const snapshot = ws.bookSnapshot(input.bookId)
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
  const ws = getWorkspace()
  const restored = restoreVersion(ws, input.versionId)
  const snapshot = ws.bookSnapshot(restored.bookId)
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
  const ws = getWorkspace()
  const version = lockVersion(ws, input.versionId, input.locked)
  const snapshot = ws.bookSnapshot(version.bookId)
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

export async function generateStepAction(input: {
  bookId: string
  step: z.infer<typeof generationStepSchema>
}) {
  const ws = getWorkspace()
  const snapshot = ws.bookSnapshot(input.bookId)
  if (!snapshot) throw new Error("Book not found")
  const result = await runGenerationStep(ws, snapshot, input.step)
  revalidatePath("/")
  revalidatePath("/books")
  revalidatePath(`/worlds/${snapshot.book.worldId}`)
  revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  revalidatePath(`/books/${input.bookId}`)
  revalidatePath(`/books/${input.bookId}/reader`)
  return result
}
