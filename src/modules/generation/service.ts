import { generateObject, generateText } from "ai"
import { z } from "zod"

import { readingLevelSchema, type BookSnapshot, type Page } from "@/modules/book/types"
import type { DecodabilityReport } from "@/modules/decodability/types"
import { type GenerationJob, type GenerationStep } from "@/modules/generation/types"
import {
  getGenerationModel,
  getGenerationModelId,
  type GenerationModelTarget,
} from "@/lib/ai-config"
import { saveBookSnapshot } from "@/modules/book/service"
import type { Workspace } from "@/modules/workspace/facade"

function now() {
  return new Date().toISOString()
}

function normalizeAssetName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ")
}

function generatedCharacterSchema() {
  return z.object({
    id: z.string(),
    worldId: z.string(),
    name: z.string(),
    description: z.string(),
    role: z.string().optional(),
    visualNotes: z.string(),
    continuityNotes: z.string(),
  })
}

function generatedSettingSchema() {
  return z.object({
    id: z.string(),
    worldId: z.string(),
    name: z.string(),
    description: z.string(),
    sensoryNotes: z.string(),
    continuityNotes: z.string(),
  })
}

function generatedPageSchema() {
  return z.object({
    id: z.string().trim().min(1),
    bookId: z.string().trim().min(1),
    worldId: z.string().trim().min(1),
    order: z.number().int().min(1),
    title: z.string().trim().min(1),
    text: z.string().trim().min(1),
    phonics: z.array(z.string().trim().min(1)).min(1),
    vocabulary: z.array(z.string().trim().min(1)).min(1),
    illustrationPrompt: z.string().trim().min(1),
    characterIds: z.array(z.string().trim().min(1)),
    settingIds: z.array(z.string().trim().min(1)),
    settingDescription: z.string().trim().min(1).optional(),
  })
}

function makeJob(
  bookId: string,
  step: GenerationStep,
  prompt: string,
  parameters: Record<string, unknown>,
): GenerationJob {
  const timestamp = now()
  return {
    id: `job-${crypto.randomUUID()}`,
    kind: step,
    subject: { type: "book", id: bookId },
    bookId,
    step,
    model: getGenerationModelId(step),
    prompt,
    parameters,
    output: {},
    status: "running",
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

function fallbackStep(snapshot: BookSnapshot, step: GenerationStep) {
  const timestamp = now()
  switch (step) {
    case "spec":
      return {
        ...snapshot,
        book: {
          ...snapshot.book,
          title: snapshot.book.title,
          subtitle: snapshot.book.subtitle,
          summary: snapshot.book.summary,
          updatedAt: timestamp,
        },
      }
    case "outline":
      return {
        ...snapshot,
        draft: {
          ...snapshot.draft,
          outline: snapshot.draft.outline.length
            ? snapshot.draft.outline
            : snapshot.pages.map((page) => `Introduce ${page.title}`),
          updatedAt: timestamp,
        },
      }
    case "characters":
      return snapshot
    case "settings":
      return snapshot
    case "pages":
      return {
        ...snapshot,
        pages: snapshot.pages.map((page, index) => ({
          ...page,
          title: page.title || `Page ${index + 1}`,
          text: page.text || `Page ${index + 1} text for ${snapshot.book.title}.`,
          phonics: page.phonics.length > 0 ? page.phonics : defaultGeneratedPhonics(snapshot),
          vocabulary: page.vocabulary.length > 0 ? page.vocabulary : defaultGeneratedVocabulary(snapshot),
          illustrationPrompt: page.illustrationPrompt || `Illustrate page ${index + 1}.`,
          updatedAt: timestamp,
        })),
      }
    case "illustrations":
      return {
        ...snapshot,
        draft: {
          ...snapshot.draft,
          illustrationNotes:
            snapshot.pages.length > 0
              ? snapshot.pages.map((page) => page.illustrationPrompt || `Illustrate ${page.title}.`)
              : snapshot.draft.illustrationNotes.length > 0
                ? snapshot.draft.illustrationNotes
                : ["Keep characters consistent across all spreads."],
          updatedAt: timestamp,
        },
      }
    case "finalize":
      return snapshot
  }
}

function combineSnapshot(snapshot: BookSnapshot, patch: Partial<BookSnapshot>): BookSnapshot {
  return {
    world: patch.world ?? snapshot.world,
    book: patch.book ?? snapshot.book,
    draft: patch.draft ?? snapshot.draft,
    pages: patch.pages ?? snapshot.pages,
    characters: patch.characters ?? snapshot.characters,
    settings: patch.settings ?? snapshot.settings,
    imageGenerations: patch.imageGenerations ?? snapshot.imageGenerations,
  }
}

function addValidationOutput(output: unknown, decodability: DecodabilityReport) {
  const validationOutput = {
    decodability: {
      summary: decodability.summary,
      findings: decodability.findings,
    },
  }

  if (output && typeof output === "object" && !Array.isArray(output)) {
    return {
      ...output,
      ...validationOutput,
    }
  }

  return {
    result: output,
    ...validationOutput,
  }
}

function defaultGeneratedPhonics(snapshot: BookSnapshot) {
  return snapshot.book.phonicsFocus.length > 0 ? [...snapshot.book.phonicsFocus] : ["short a"]
}

function defaultGeneratedVocabulary(snapshot: BookSnapshot) {
  return snapshot.book.vocabularyFocus.length > 0 ? [...snapshot.book.vocabularyFocus] : ["see"]
}

function makeGeneratedPageFallback(
  snapshot: BookSnapshot,
  index: number,
  sourcePage?: Page,
): Page {
  const timestamp = now()
  const pageNumber = index + 1
  return {
    id: sourcePage?.id ?? `page-fallback-${pageNumber}`,
    bookId: snapshot.book.id,
    worldId: snapshot.book.worldId,
    order: pageNumber,
    title: sourcePage?.title || `Page ${pageNumber}`,
    text: sourcePage?.text || `Page ${pageNumber} text for ${snapshot.book.title}.`,
    phonics: sourcePage?.phonics.length ? sourcePage.phonics : defaultGeneratedPhonics(snapshot),
    vocabulary: sourcePage?.vocabulary.length ? sourcePage.vocabulary : defaultGeneratedVocabulary(snapshot),
    illustrationPrompt: sourcePage?.illustrationPrompt || `Illustrate page ${pageNumber}.`,
    characterIds: [...(sourcePage?.characterIds ?? [])],
    settingIds: [...(sourcePage?.settingIds ?? [])],
    settingDescription: sourcePage?.settingDescription,
    updatedAt: timestamp,
  }
}

function normalizeGeneratedPages(snapshot: BookSnapshot, sourcePages: Page[]) {
  const targetPageCount = snapshot.book.targetPageCount
  const knownCharacterIds = new Set(snapshot.characters.map((character) => character.id))
  const knownSettingIds = new Set(snapshot.settings.map((setting) => setting.id))
  const fallbackPages = fallbackStep(snapshot, "pages").pages
  const trimmedSourcePages = sourcePages.slice(0, targetPageCount)
  const repairedPages = Array.from({ length: targetPageCount }, (_, index) => {
    const sourcePage = trimmedSourcePages[index]
    const fallbackPage = fallbackPages[index] ?? makeGeneratedPageFallback(snapshot, index)
    const normalizedCharacterIds = Array.from(
      new Set((sourcePage?.characterIds ?? fallbackPage.characterIds).filter((id) => knownCharacterIds.has(id))),
    )
    const normalizedSettingIds = Array.from(
      new Set((sourcePage?.settingIds ?? fallbackPage.settingIds).filter((id) => knownSettingIds.has(id))),
    )

    return {
      ...fallbackPage,
      ...sourcePage,
      id: `page-${crypto.randomUUID()}`,
      bookId: snapshot.book.id,
      worldId: snapshot.book.worldId,
      order: index + 1,
      title: sourcePage?.title?.trim() || fallbackPage.title,
      text: sourcePage?.text?.trim() || fallbackPage.text,
      phonics: sourcePage?.phonics?.map((value) => value.trim()).filter(Boolean).length
        ? sourcePage.phonics.map((value) => value.trim()).filter(Boolean)
        : fallbackPage.phonics,
      vocabulary: sourcePage?.vocabulary?.map((value) => value.trim()).filter(Boolean).length
        ? sourcePage.vocabulary.map((value) => value.trim()).filter(Boolean)
        : fallbackPage.vocabulary,
      illustrationPrompt:
        sourcePage?.illustrationPrompt?.trim() || fallbackPage.illustrationPrompt,
      characterIds: normalizedCharacterIds,
      settingIds: normalizedSettingIds,
      settingDescription: sourcePage?.settingDescription?.trim() || fallbackPage.settingDescription,
      updatedAt: now(),
    } satisfies Page
  })

  const repair = {
    targetPageCount,
    sourcePageCount: sourcePages.length,
    trimmedPageCount: Math.max(0, sourcePages.length - targetPageCount),
    addedPageCount: Math.max(0, targetPageCount - sourcePages.length),
    replacedPageIds: sourcePages.slice(0, targetPageCount).map((page) => page.id),
    discardedPageIds: sourcePages.slice(targetPageCount).map((page) => page.id),
    normalizedPageIds: repairedPages.map((page) => page.id),
    removedCharacterIds: sourcePages
      .flatMap((page) => page.characterIds)
      .filter((id) => !knownCharacterIds.has(id)),
    removedSettingIds: sourcePages
      .flatMap((page) => page.settingIds)
      .filter((id) => !knownSettingIds.has(id)),
  }

  return {
    pages: repairedPages,
    repair,
  }
}

function upsertGeneratedCharacter(
  workspace: Workspace,
  worldId: string,
  suggestion: z.infer<ReturnType<typeof generatedCharacterSchema>>,
) {
  const timestamp = now()
  const name = suggestion.name.trim() || "Untitled Character"
  const existing = workspace.characters
    .findAll()
    .find(
      (character) =>
        character.worldId === worldId && normalizeAssetName(character.name) === normalizeAssetName(name),
    )

  if (existing) {
    return {
      character: workspace.characters.upsert({
      ...existing,
      name,
      description: suggestion.description.trim(),
      role: suggestion.role?.trim() || existing.role,
      visualNotes: suggestion.visualNotes.trim(),
      continuityNotes: suggestion.continuityNotes.trim(),
      updatedAt: timestamp,
      }),
      created: false,
    }
  }

  return {
    character: workspace.characters.upsert({
    id: `character-${crypto.randomUUID()}`,
    worldId,
    name,
    description: suggestion.description.trim(),
    role: suggestion.role?.trim() || undefined,
    visualNotes: suggestion.visualNotes.trim(),
    continuityNotes: suggestion.continuityNotes.trim(),
    referenceImageUrl: undefined,
    referenceImageGenerationId: undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
    }),
    created: true,
  }
}

function upsertGeneratedSetting(
  workspace: Workspace,
  worldId: string,
  suggestion: z.infer<ReturnType<typeof generatedSettingSchema>>,
) {
  const timestamp = now()
  const name = suggestion.name.trim() || "Untitled Setting"
  const existing = workspace.settings
    .findAll()
    .find(
      (setting) =>
        setting.worldId === worldId && normalizeAssetName(setting.name) === normalizeAssetName(name),
    )

  if (existing) {
    return {
      setting: workspace.settings.upsert({
      ...existing,
      name,
      description: suggestion.description.trim(),
      sensoryNotes: suggestion.sensoryNotes.trim(),
      continuityNotes: suggestion.continuityNotes.trim(),
      updatedAt: timestamp,
      }),
      created: false,
    }
  }

  return {
    setting: workspace.settings.upsert({
    id: `setting-${crypto.randomUUID()}`,
    worldId,
    name,
    description: suggestion.description.trim(),
    sensoryNotes: suggestion.sensoryNotes.trim(),
    continuityNotes: suggestion.continuityNotes.trim(),
    referenceImageUrl: undefined,
    referenceImageGenerationId: undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
    }),
    created: true,
  }
}

async function generateStructured<T>({
  target,
  prompt,
  schema,
  fallback,
}: {
  target: GenerationModelTarget
  prompt: string
  schema: z.ZodType<T>
  fallback: T
}) {
  try {
    const result = await generateObject({
      model: getGenerationModel(target),
      schema,
      prompt,
      system:
        "You are a production book editor. Return concise, coherent, print-ready output that stays consistent with the existing assets.",
    })
    return {
      output: result.object,
      usage: result.usage,
      finishReason: result.finishReason,
      provider: "ai-gateway",
    }
  } catch {
    return {
      output: fallback,
      usage: undefined,
      finishReason: "fallback" as const,
      provider: "local",
    }
  }
}

export function recordGenerationJob(workspace: Workspace, job: GenerationJob) {
  return workspace.generationJobs.upsert(job)
}

export type GenerationContext = {
  storyPrompt?: string
  characterIds?: string[]
  settingIds?: string[]
}

function formatContextForPrompt(snapshot: BookSnapshot, context: GenerationContext | undefined) {
  if (!context) return ""
  const parts: string[] = []
  if (snapshot.world.styleGuide) {
    parts.push(`Illustration style guide for this world:\n${snapshot.world.styleGuide}`)
  }
  if (context.storyPrompt?.trim()) {
    parts.push(`Story idea from the author:\n${context.storyPrompt.trim()}`)
  }
  if (context.characterIds?.length) {
    const lines = context.characterIds
      .map((id) => snapshot.characters.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .map((c) => `- ${c.name} (id: ${c.id}): ${c.description || c.role || ""}`.trim())
    if (lines.length) parts.push(`Featured characters (link by id on relevant pages):\n${lines.join("\n")}`)
  }
  if (context.settingIds?.length) {
    const lines = context.settingIds
      .map((id) => snapshot.settings.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((s) => `- ${s.name} (id: ${s.id}): ${s.description || ""}`.trim())
    if (lines.length) parts.push(`Featured settings (link by id on relevant pages):\n${lines.join("\n")}`)
  }
  if (snapshot.book.phonicsFocus.length) {
    parts.push(`Phonics constraints for page text: ${snapshot.book.phonicsFocus.join(", ")}`)
  }
  if (snapshot.book.vocabularyFocus.length) {
    parts.push(`Vocabulary constraints for page text: ${snapshot.book.vocabularyFocus.join(", ")}`)
  }
  parts.push(`Reading level: ${snapshot.book.readingLevel}; target page count: ${snapshot.book.targetPageCount}.`)
  return parts.length ? `\n\n${parts.join("\n\n")}` : ""
}

export async function runGenerationStep(
  workspace: Workspace,
  snapshot: BookSnapshot,
  step: GenerationStep,
  context?: GenerationContext,
) {
  const contextBlock = formatContextForPrompt(snapshot, context)
  const prompt = `Generate the ${step} artifact for "${snapshot.book.title}". Keep the reusable character and setting assets aligned across the entire book.${contextBlock}`
  const job = makeJob(snapshot.book.id, step, prompt, {
    bookId: snapshot.book.id,
    draftId: snapshot.draft.id,
  })
  recordGenerationJob(workspace, job)

  const fallback = fallbackStep(snapshot, step)

  let resultSnapshot = fallback
  let output: unknown = fallback

  if (step === "spec") {
    const generated = await generateStructured({
      target: step,
      prompt,
      schema: z.object({
        title: z.string(),
        subtitle: z.string(),
        summary: z.string(),
        readingLevel: readingLevelSchema,
        phonicsFocus: z.array(z.string()),
        vocabularyFocus: z.array(z.string()),
        targetPageCount: z.number().int().min(4),
      }),
      fallback: {
        title: snapshot.book.title,
        subtitle: snapshot.book.subtitle,
        summary: snapshot.book.summary,
        readingLevel: snapshot.book.readingLevel,
        phonicsFocus: snapshot.book.phonicsFocus,
        vocabularyFocus: snapshot.book.vocabularyFocus,
        targetPageCount: snapshot.book.targetPageCount,
      },
    })
    output = generated.output
    const typed = generated.output as {
      title: string
      subtitle: string
      summary: string
      readingLevel: BookSnapshot["book"]["readingLevel"]
      phonicsFocus: string[]
      vocabularyFocus: string[]
      targetPageCount: number
    }
    resultSnapshot = combineSnapshot(snapshot, {
      book: {
        ...snapshot.book,
        title: typed.title,
        subtitle: typed.subtitle,
        summary: typed.summary,
        readingLevel: typed.readingLevel,
        phonicsFocus: typed.phonicsFocus,
        vocabularyFocus: typed.vocabularyFocus,
        targetPageCount: typed.targetPageCount,
        updatedAt: now(),
      },
    })
  } else if (step === "outline") {
    const generated = await generateStructured({
      target: step,
      prompt,
      schema: z.object({
        outline: z.array(z.string()),
        illustrationNotes: z.array(z.string()),
        phonicsCommentary: z.string().optional(),
      }),
      fallback: {
        outline: snapshot.draft.outline,
        illustrationNotes: snapshot.draft.illustrationNotes,
      },
    })
    output = generated.output
    const typed = generated.output as {
      outline: string[]
      illustrationNotes: string[]
      phonicsCommentary?: string
    }
    resultSnapshot = combineSnapshot(snapshot, {
      draft: {
        ...snapshot.draft,
        outline: typed.outline,
        illustrationNotes: typed.illustrationNotes,
        updatedAt: now(),
      },
    })
  } else if (step === "characters") {
    const generated = await generateStructured({
      target: step,
      prompt: `${prompt}\n\nReturn canonical character records for the book's world. Upsert by name when possible and keep the fields concise, reusable, and honest.`,
      schema: z.object({
        characters: z.array(generatedCharacterSchema()),
      }),
      fallback: {
        characters: snapshot.characters.map((character) => ({
          id: character.id,
          worldId: character.worldId,
          name: character.name,
          description: character.description,
          role: character.role,
          visualNotes: character.visualNotes,
          continuityNotes: character.continuityNotes,
        })),
      },
    })
    const typed = generated.output as {
      characters: Array<z.infer<ReturnType<typeof generatedCharacterSchema>>>
    }
    const persistedCharacters = typed.characters.map((character) =>
      upsertGeneratedCharacter(workspace, snapshot.world.id, character),
    )
    output = {
      characters: typed.characters.map((character, index) => ({
        suggestedId: character.id,
        persistedId: persistedCharacters[index]?.character.id,
        action: persistedCharacters[index]?.created ? "created" : "updated",
        name: persistedCharacters[index]?.character.name,
      })),
    }
    resultSnapshot = combineSnapshot(snapshot, {
      characters: workspace.characters.findAll().filter((character) => character.worldId === snapshot.world.id),
    })
  } else if (step === "settings") {
    const generated = await generateStructured({
      target: step,
      prompt: `${prompt}\n\nReturn canonical setting records for the book's world. Upsert by name when possible and keep the fields concise, reusable, and honest.`,
      schema: z.object({
        settings: z.array(generatedSettingSchema()),
      }),
      fallback: {
        settings: snapshot.settings.map((setting) => ({
          id: setting.id,
          worldId: setting.worldId,
          name: setting.name,
          description: setting.description,
          sensoryNotes: setting.sensoryNotes,
          continuityNotes: setting.continuityNotes,
        })),
      },
    })
    const typed = generated.output as {
      settings: Array<z.infer<ReturnType<typeof generatedSettingSchema>>>
    }
    const persistedSettings = typed.settings.map((setting) =>
      upsertGeneratedSetting(workspace, snapshot.world.id, setting),
    )
    output = {
      settings: typed.settings.map((setting, index) => ({
        suggestedId: setting.id,
        persistedId: persistedSettings[index]?.setting.id,
        action: persistedSettings[index]?.created ? "created" : "updated",
        name: persistedSettings[index]?.setting.name,
      })),
    }
    resultSnapshot = combineSnapshot(snapshot, {
      settings: workspace.settings.findAll().filter((setting) => setting.worldId === snapshot.world.id),
    })
  } else if (step === "pages") {
    const generated = await generateStructured({
      target: step,
      prompt,
      schema: z.object({
        pages: z.array(generatedPageSchema()).min(1),
      }),
      fallback: {
        pages: Array.from({ length: snapshot.book.targetPageCount }, (_, index) =>
          makeGeneratedPageFallback(snapshot, index, snapshot.pages[index]),
        ),
      },
    })
    const typed = generated.output as { pages: Array<z.infer<ReturnType<typeof generatedPageSchema>>> }
    const normalized = normalizeGeneratedPages(
      snapshot,
      typed.pages.map((page) => ({
        id: page.id,
        bookId: page.bookId,
        worldId: page.worldId,
        order: page.order,
        title: page.title,
        text: page.text,
        phonics: page.phonics,
        vocabulary: page.vocabulary,
        illustrationPrompt: page.illustrationPrompt,
        characterIds: page.characterIds,
        settingIds: page.settingIds,
        settingDescription: page.settingDescription,
        updatedAt: now(),
      })),
    )
    output = {
      pages: normalized.pages.map((page, index) => ({
        sourceId: typed.pages[index]?.id ?? page.id,
        id: page.id,
        bookId: page.bookId,
        worldId: page.worldId,
        order: page.order,
        title: page.title,
        text: page.text,
        phonics: page.phonics,
        vocabulary: page.vocabulary,
        illustrationPrompt: page.illustrationPrompt,
        characterIds: page.characterIds,
        settingIds: page.settingIds,
        settingDescription: page.settingDescription,
      })),
      repair: normalized.repair,
    }
    resultSnapshot = combineSnapshot(snapshot, {
      pages: normalized.pages,
      draft: {
        ...snapshot.draft,
        pageOrder: normalized.pages.map((page) => page.id),
        updatedAt: now(),
      },
    })
  } else if (step === "illustrations") {
    const generated = await generateStructured({
      target: step,
      prompt: `${prompt}\n\nReturn concise illustration prompts for the current pages. Do not describe finished images or reference sheets; only supply child-readable scene prompts that can be edited later.`,
      schema: z.object({
        illustrationNotes: z.array(z.string()),
      }),
      fallback: {
        illustrationNotes:
          snapshot.pages.length > 0
            ? snapshot.pages.map((page) => page.illustrationPrompt || `Illustrate ${page.title}.`)
            : snapshot.draft.illustrationNotes,
      },
    })
    const typed = generated.output as { illustrationNotes: string[] }
    output = typed
    resultSnapshot = combineSnapshot(snapshot, {
      draft: {
        ...snapshot.draft,
        illustrationNotes: typed.illustrationNotes,
        updatedAt: now(),
      },
    })
  } else {
    const generated = await generateStructured({
      target: "exportSummary",
      prompt,
      schema: z.object({
        releaseNotes: z.array(z.string()),
      }),
      fallback: {
        releaseNotes: ["Ready for review.", "Pages align with the seed asset library."],
      },
    })
    output = generated.output
  }

  const savedSnapshot = saveBookSnapshot(workspace, {
    ...resultSnapshot,
    book: {
      ...resultSnapshot.book,
      status: "draft",
    },
  })
  const persistedSnapshot = workspace.bookSnapshot(resultSnapshot.book.id)
  const completedJob: GenerationJob = {
    ...job,
    output:
      step === "pages" && persistedSnapshot
        ? addValidationOutput(output, persistedSnapshot.decodability)
        : output,
    status: "complete",
    updatedAt: now(),
  }
  recordGenerationJob(workspace, completedJob)
  return {
    snapshot: persistedSnapshot ?? savedSnapshot,
    job: completedJob,
  }
}

export async function runWizardPipeline(
  workspace: Workspace,
  bookId: string,
  context: GenerationContext,
) {
  const steps: GenerationStep[] = ["spec", "outline", "pages"]
  let lastSnapshot: BookSnapshot | undefined
  for (const step of steps) {
    const snapshot = workspace.bookSnapshot(bookId)
    if (!snapshot) throw new Error(`Book ${bookId} not found`)
    const result = await runGenerationStep(workspace, snapshot, step, context)
    lastSnapshot = result.snapshot as BookSnapshot
  }
  return lastSnapshot
}

export async function generateBookExportSummary(snapshot: BookSnapshot) {
  const prompt = `Summarize the export readiness of "${snapshot.book.title}" in a brief checklist.`
  try {
    const result = await generateText({
      model: getGenerationModel("exportSummary"),
      prompt,
    })
    return result.text
  } catch {
    return [
      `Book: ${snapshot.book.title}`,
      `Pages: ${snapshot.pages.length}`,
      `Characters: ${snapshot.characters.length}`,
      `Settings: ${snapshot.settings.length}`,
    ].join("\n")
  }
}
