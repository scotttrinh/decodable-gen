import { generateObject, generateText } from "ai"
import { z } from "zod"

import {
  characterSchema,
  illustrationSchema,
  pageSchema,
  readingLevelSchema,
  settingSchema,
  type BookSnapshot,
  type GenerationJob,
  type GenerationStep,
} from "@/lib/book-types"
import { getGenerationModel, getGenerationModelId, type GenerationModelTarget } from "@/lib/ai-config"
import { recordGenerationJob, saveBookSnapshot } from "@/lib/store"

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
    book: patch.book ?? snapshot.book,
    draft: patch.draft ?? snapshot.draft,
    chapters: patch.chapters ?? snapshot.chapters,
    pages: patch.pages ?? snapshot.pages,
    characters: patch.characters ?? snapshot.characters,
    settings: patch.settings ?? snapshot.settings,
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

export async function runGenerationStep(
  snapshot: BookSnapshot,
  step: GenerationStep,
) {
  const prompt = `Generate the ${step} artifact for "${snapshot.book.title}". Keep the reusable character and setting assets aligned across the entire book.`
  const job = makeJob(snapshot.book.id, step, prompt, {
    bookId: snapshot.book.id,
    draftId: snapshot.draft.id,
  })
  recordGenerationJob(job)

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
        notes: z.array(z.string()),
      }),
      fallback: {
        outline: snapshot.draft.outline,
        notes: snapshot.draft.illustrationNotes,
      },
    })
    output = generated.output
    const typed = generated.output as { outline: string[]; notes: string[] }
    resultSnapshot = combineSnapshot(snapshot, {
      draft: {
        ...snapshot.draft,
        outline: typed.outline,
        illustrationNotes: typed.notes,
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
            bookId: z.string(),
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
            bookId: z.string(),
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
            chapterId: z.string(),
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
            pageId: z.string(),
          }),
        ),
      }),
      fallback: {
        illustrations: snapshot.pages.map((page) => ({
          id: `illustration-${page.id}`,
          bookId: snapshot.book.id,
          pageId: page.id,
          prompt: page.illustrationPrompt,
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
  recordGenerationJob(completedJob)
  saveBookSnapshot(resultSnapshot)
  return {
    snapshot: resultSnapshot,
    job: completedJob,
  }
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
