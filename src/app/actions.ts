"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getWorkspace } from "@/data/workspace-bootstrap"
import { generationStepSchema } from "@/modules/generation/types"
import { readingLevelSchema } from "@/modules/book/types"
import {
  createWorld,
  updateWorld,
} from "@/modules/world/service"
import {
  createBook,
  createVersionFromDraft,
  lockVersion,
  restoreVersion,
  selectPageIllustration,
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
  generateCharacterImage,
  generateSettingImage,
  setCharacterReferenceImage,
  setSettingReferenceImage,
} from "@/modules/canon/service"
import {
  createStyle,
  updateStyle,
} from "@/modules/style/service"
import { runGenerationStep, runWizardPipeline } from "@/modules/generation/service"
import { generatePageIllustration } from "@/modules/generation/page-illustration"
import {
  acceptBookPlan,
  acceptWorldPlan,
  generateBookPlan,
  generateWorldPlan,
} from "@/modules/creation/service"

const styleFormSchema = z.object({
  styleId: z.string().optional(),
  name: z.string().min(1),
  description: z.string(),
  promptSnippet: z.string().min(1),
  imageUrl: z.string().url().optional().or(z.literal("")),
})

export async function createStyleAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = styleFormSchema.parse(input)
  const style = createStyle(ws, {
    name: parsed.name,
    description: parsed.description,
    promptSnippet: parsed.promptSnippet,
    imageUrl: parsed.imageUrl || undefined,
  })
  revalidatePath("/")
  revalidatePath("/styles")
  return style
}

export async function saveStyleAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = styleFormSchema.parse(input)
  if (!parsed.styleId) throw new Error("Style ID is required for update")
  const style = updateStyle(ws, parsed.styleId, {
    name: parsed.name,
    description: parsed.description,
    promptSnippet: parsed.promptSnippet,
    imageUrl: parsed.imageUrl || undefined,
  })
  revalidatePath("/")
  revalidatePath("/styles")
  return style
}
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
  settingDescription: z.string().optional(),
})

const selectPageIllustrationSchema = z.object({
  bookId: z.string(),
  pageId: z.string(),
  illustrationId: z.string(),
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
  revalidatePath(`/api/books/${parsed.bookId}/pdf`)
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
    settingDescription: parsed.settingDescription,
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
  revalidatePath(`/books/${parsed.bookId}/pages/${parsed.pageId}`)
  revalidatePath(`/api/books/${parsed.bookId}/pdf`)
  return { ok: true }
}

export async function selectPageIllustrationAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = selectPageIllustrationSchema.parse(input)
  const selected = selectPageIllustration(ws, parsed.bookId, parsed.pageId, parsed.illustrationId)
  const snapshot = ws.bookSnapshot(parsed.bookId)
  revalidatePath("/")
  revalidatePath("/books")
  if (snapshot) {
    revalidatePath(`/worlds/${snapshot.book.worldId}`)
    revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
  }
  revalidatePath(`/books/${parsed.bookId}`)
  revalidatePath(`/books/${parsed.bookId}/reader`)
  revalidatePath(`/books/${parsed.bookId}/pages/${parsed.pageId}`)
  revalidatePath(`/api/books/${parsed.bookId}/pdf`)
  return { ok: true, selected }
}

const pageIllustrationActionSchema = z.object({
  bookId: z.string(),
  pageId: z.string(),
  prompt: z.string().optional(),
})

export async function generatePageIllustrationAction(input: unknown) {
  const ws = getWorkspace()
  const parsed = pageIllustrationActionSchema.parse(input)
  await generatePageIllustration(ws, parsed.pageId, parsed.bookId, {
    prompt: parsed.prompt,
  })
  revalidatePath(`/books/${parsed.bookId}`)
  revalidatePath(`/books/${parsed.bookId}/reader`)
  revalidatePath(`/books/${parsed.bookId}/pages/${parsed.pageId}`)
  revalidatePath(`/api/books/${parsed.bookId}/pdf`)
  return { ok: true }
}

export async function generateWorldPlanAction(input: unknown) {
  const ws = getWorkspace()
  return generateWorldPlan(ws, input)
}

export async function acceptWorldPlanAction(input: unknown) {
  const ws = getWorkspace()
  const result = acceptWorldPlan(ws, input)
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${result.worldId}`)
  revalidatePath(`/worlds/${result.worldId}/assets`)
  return result
}

export async function generateBookPlanAction(input: unknown) {
  const ws = getWorkspace()
  return generateBookPlan(ws, input)
}

export async function acceptBookPlanAction(input: unknown) {
  const ws = getWorkspace()
  const result = await acceptBookPlan(ws, input)
  revalidatePath("/")
  revalidatePath("/books")
  if (result.bookId) {
    const snapshot = ws.bookSnapshot(result.bookId)
    if (snapshot) {
      revalidatePath(`/worlds/${snapshot.book.worldId}`)
      revalidatePath(`/worlds/${snapshot.book.worldId}/assets`)
    }
    revalidatePath(`/books/${result.bookId}`)
    revalidatePath(`/books/${result.bookId}/reader`)
    revalidatePath(`/api/books/${result.bookId}/pdf`)
  }
  return result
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
  scaffoldedCharacters: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().default(""),
      }),
    )
    .default([]),
  scaffoldedSettings: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().default(""),
      }),
    )
    .default([]),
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

  // Create scaffolded characters and settings
  const createdCharacterIds = parsed.scaffoldedCharacters.map((scaffold) => {
    const character = createCharacter(ws, {
      worldId: worldId!,
      name: scaffold.name,
      description: scaffold.description,
    })
    return character.id
  })

  const createdSettingIds = parsed.scaffoldedSettings.map((scaffold) => {
    const setting = createSetting(ws, {
      worldId: worldId!,
      name: scaffold.name,
      description: scaffold.description,
    })
    return setting.id
  })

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
    characterIds: [...parsed.characterIds, ...createdCharacterIds],
    settingIds: [...parsed.settingIds, ...createdSettingIds],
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
  name?: string
  description?: string
  visualNotes?: string
  continuityNotes?: string
}) {
  const ws = getWorkspace()
  const character = createCharacter(ws, {
    worldId: input.worldId,
    name: input.name,
    description: input.description,
    visualNotes: input.visualNotes,
    continuityNotes: input.continuityNotes,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${input.worldId}`)
  revalidatePath(`/worlds/${input.worldId}/assets`)
  return character
}

export async function createSettingAction(input: {
  worldId: string
  name?: string
  description?: string
  sensoryNotes?: string
  continuityNotes?: string
}) {
  const ws = getWorkspace()
  const setting = createSetting(ws, {
    worldId: input.worldId,
    name: input.name,
    description: input.description,
    sensoryNotes: input.sensoryNotes,
    continuityNotes: input.continuityNotes,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${input.worldId}`)
  revalidatePath(`/worlds/${input.worldId}/assets`)
  return setting
}

export async function updateCharacterAction(input: {
  characterId: string
  name?: string
  description?: string
  visualNotes?: string
  continuityNotes?: string
}) {
  const ws = getWorkspace()
  const updated = updateCharacter(ws, input.characterId, {
    name: input.name,
    description: input.description,
    visualNotes: input.visualNotes,
    continuityNotes: input.continuityNotes,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${updated.worldId}`)
  revalidatePath(`/worlds/${updated.worldId}/assets`)
  return updated
}

export async function updateSettingAction(input: {
  settingId: string
  name?: string
  description?: string
  sensoryNotes?: string
  continuityNotes?: string
}) {
  const ws = getWorkspace()
  const updated = updateSetting(ws, input.settingId, {
    name: input.name,
    description: input.description,
    sensoryNotes: input.sensoryNotes,
    continuityNotes: input.continuityNotes,
  })
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${updated.worldId}`)
  revalidatePath(`/worlds/${updated.worldId}/assets`)
  return updated
}

export async function generateCharacterImageAction(input: {
  characterId: string
  adjustments?: string
  promote?: boolean
  mode?: "generate" | "adjust"
  name?: string
  description?: string
  visualNotes?: string
  continuityNotes?: string
}) {
  const ws = getWorkspace()
  const updated = await generateCharacterImage(ws, input.characterId, input)
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${updated.worldId}`)
  revalidatePath(`/worlds/${updated.worldId}/assets`)
  return updated
}

export async function generateSettingImageAction(input: {
  settingId: string
  adjustments?: string
  promote?: boolean
  mode?: "generate" | "adjust"
  name?: string
  description?: string
  sensoryNotes?: string
  continuityNotes?: string
}) {
  const ws = getWorkspace()
  const updated = await generateSettingImage(ws, input.settingId, input)
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${updated.worldId}`)
  revalidatePath(`/worlds/${updated.worldId}/assets`)
  return updated
}

export async function setCharacterReferenceImageAction(input: {
  characterId: string
  generationId: string
}) {
  const ws = getWorkspace()
  const updated = setCharacterReferenceImage(ws, input.characterId, input.generationId)
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${updated.worldId}`)
  revalidatePath(`/worlds/${updated.worldId}/assets`)
  return updated
}

export async function setSettingReferenceImageAction(input: {
  settingId: string
  generationId: string
}) {
  const ws = getWorkspace()
  const updated = setSettingReferenceImage(ws, input.settingId, input.generationId)
  revalidatePath("/")
  revalidatePath("/worlds")
  revalidatePath(`/worlds/${updated.worldId}`)
  revalidatePath(`/worlds/${updated.worldId}/assets`)
  return updated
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
