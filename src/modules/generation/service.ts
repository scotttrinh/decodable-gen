import { generateObject, generateText } from "ai"
import { z } from "zod"

import { readingLevelSchema, type BookSnapshot } from "@/modules/book/types"
import { characterSchema } from "@/modules/canon/types"
import { settingSchema } from "@/modules/canon/types"
import { pageSchema } from "@/modules/book/types"
import { illustrationSchema, type GenerationJob, type GenerationStep } from "@/modules/generation/types"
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

function makeJob(
  bookId: string,
  step: GenerationStep,
  prompt: string,
  parameters: Record<string, unknown>,
): GenerationJob {
  const timestamp = now()
  return {
    id: `job-${crypto.randomUUID()}`,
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
          text: page.text || `Page ${index + 1} text for ${snapshot.book.title}.`,
          updatedAt: timestamp,
        })),
      }
    case "illustrations":
      return {
        ...snapshot,
        draft: {
          ...snapshot.draft,
          illustrationNotes:
            snapshot.draft.illustrationNotes.length > 0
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
      prompt,
      schema: z.object({
        characters: z.array(
          characterSchema.omit({ updatedAt: true }).extend({
            id: z.string(),
            worldId: z.string(),
          }),
        ),
      }),
      fallback: { characters: snapshot.characters },
    })
    output = generated.output
  } else if (step === "settings") {
    const generated = await generateStructured({
      target: step,
      prompt,
      schema: z.object({
        settings: z.array(
          settingSchema.omit({ updatedAt: true }).extend({
            id: z.string(),
            worldId: z.string(),
          }),
        ),
      }),
      fallback: { settings: snapshot.settings },
    })
    output = generated.output
  } else if (step === "pages") {
    const generated = await generateStructured({
      target: step,
      prompt,
      schema: z.object({
        pages: z.array(
          pageSchema.omit({ updatedAt: true }).extend({
            id: z.string(),
            bookId: z.string(),
            worldId: z.string(),
          }),
        ),
      }),
      fallback: { pages: snapshot.pages },
    })
    output = generated.output
    const typed = generated.output as { pages: Array<z.infer<typeof pageSchema>> }
    resultSnapshot = combineSnapshot(snapshot, {
      pages: typed.pages.map((page, index) => ({
        ...page,
        bookId: snapshot.book.id,
        worldId: snapshot.book.worldId,
        order: index + 1,
        updatedAt: now(),
      })),
    })
  } else if (step === "illustrations") {
    const generated = await generateStructured({
      target: step,
      prompt,
      schema: z.object({
        illustrations: z.array(
          illustrationSchema.omit({ updatedAt: true }).extend({
            id: z.string(),
            bookId: z.string(),
            worldId: z.string(),
            pageId: z.string(),
          }),
        ),
      }),
      fallback: {
        illustrations: snapshot.pages.map((page) => ({
          id: `illustration-${page.id}`,
          bookId: snapshot.book.id,
          worldId: snapshot.book.worldId,
          pageId: page.id,
          prompt: page.illustrationPrompt,
          model: "",
          status: "generated" as const,
        })),
      },
    })
    output = generated.output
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

  const completedJob: GenerationJob = {
    ...job,
    output,
    status: "complete",
    updatedAt: now(),
  }
  recordGenerationJob(workspace, completedJob)
  saveBookSnapshot(workspace, {
    ...resultSnapshot,
    book: {
      ...resultSnapshot.book,
      status: "draft",
    },
  })
  return {
    snapshot: {
      ...resultSnapshot,
      book: {
        ...resultSnapshot.book,
        status: "draft",
      },
    },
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
