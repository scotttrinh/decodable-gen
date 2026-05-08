import { generateImage, generateObject, generateText } from "ai"
import { z } from "zod"

import { readingLevelSchema, type BookSnapshot } from "@/modules/book/types"
import { characterSchema } from "@/modules/canon/types"
import { settingSchema } from "@/modules/canon/types"
import { pageSchema } from "@/modules/book/types"
import { illustrationSchema, type GenerationJob, type GenerationStep } from "@/modules/generation/types"
import { composeAssetPrompt } from "@/modules/asset/prompt"
import { getAssetProjectImageOutput } from "@/modules/asset/prompt"
import type { AssetProject } from "@/modules/asset/types"
import {
  getAssetImageModel,
  getAssetImageModelId,
  getGenerationModel,
  getGenerationModelId,
  type AssetImageModelTarget,
  type GenerationModelTarget,
} from "@/lib/ai-config"
import {
  readGeneratedAssetFile,
  saveGeneratedAssetFile,
} from "@/modules/generation/assets-fs"
import { saveBookSnapshot } from "@/modules/book/service"
import { saveAssetProject } from "@/modules/asset/service"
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
    case "asset-sheet":
      return snapshot
  }
}

function combineSnapshot(snapshot: BookSnapshot, patch: Partial<BookSnapshot>): BookSnapshot {
  return {
    world: patch.world ?? snapshot.world,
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

function makeAssetJob(
  project: AssetProject,
  prompt: string,
  parameters: Record<string, unknown>,
) {
  const timestamp = now()
  return {
    id: `job-${crypto.randomUUID()}`,
    bookId: project.bookId,
    step: "asset-sheet" as const,
    model: getGenerationModelId("asset-sheet"),
    prompt,
    parameters,
    output: {},
    status: "running" as const,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

function buildAssetPrompt(project: AssetProject, adjustments?: string) {
  const basePrompt = project.prompt.trim() || composeAssetPrompt(project)
  const trimmedAdjustments = adjustments?.trim()

  if (trimmedAdjustments) {
    return `${basePrompt}\n\nAdjustment notes:\n${trimmedAdjustments}`
  }

  return basePrompt
}

function buildFallbackAssetImage(project: AssetProject, prompt: string, sourceLabel: string) {
  const title = `${project.name} ${project.kind} sheet`
  const safePrompt = prompt.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  const safeSource = sourceLabel.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  const viewBoxWidth = project.kind === "character" ? 1200 : 1600
  const viewBoxHeight = project.kind === "character" ? 1500 : 900
  const innerWidth = viewBoxWidth - 96
  const innerHeight = viewBoxHeight - 96
  const markup = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxWidth} ${viewBoxHeight}">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#f7f2ea" />
          <stop offset="100%" stop-color="#e8eef3" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)" />
      <rect x="48" y="48" width="${innerWidth}" height="${innerHeight}" rx="32" fill="rgba(255,255,255,0.74)" stroke="#c4c9cf" stroke-width="3" />
      <text x="80" y="128" fill="#1f2937" font-size="42" font-family="Arial, Helvetica, sans-serif" font-weight="700">${title}</text>
      <text x="80" y="180" fill="#4b5563" font-size="24" font-family="Arial, Helvetica, sans-serif">${safeSource}</text>
      <text x="80" y="260" fill="#111827" font-size="26" font-family="Arial, Helvetica, sans-serif">${safePrompt}</text>
    </svg>
  `
  return new TextEncoder().encode(markup)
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
    parts.push(`Phonics focus to emphasize: ${snapshot.book.phonicsFocus.join(", ")}`)
  }
  if (snapshot.book.vocabularyFocus.length) {
    parts.push(`Sight word / vocabulary focus: ${snapshot.book.vocabularyFocus.join(", ")}`)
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
  if (step === "asset-sheet") {
    throw new Error("Asset sheet generation uses the asset project pipeline")
  }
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
            bookId: z.string(),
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

export async function runAssetProjectGeneration(
  workspace: Workspace,
  project: AssetProject,
  options: {
    adjustments?: string
    mode?: "generate" | "adjust"
  } = {},
) {
  const target: AssetImageModelTarget =
    project.kind === "character" ? "asset-character" : "asset-setting"
  const prompt = buildAssetPrompt(project, options.adjustments)
  const job = makeAssetJob(project, prompt, {
    assetProjectId: project.id,
    kind: project.kind,
    layoutPanelCount: project.layoutSpec.panels.length,
    mode: options.mode ?? "generate",
    adjustments: options.adjustments?.trim() ?? "",
  })
  recordGenerationJob(workspace, job)

  const existingImage = getAssetProjectImageOutput(project)
  const previousImage =
    options.mode === "adjust" && existingImage?.imagePath
      ? readGeneratedAssetFile(existingImage.imagePath)
      : undefined

  let generatedImageBytes: Uint8Array | undefined
  let generatedMediaType = "image/png"
  let generationSource = "ai-gateway"

  try {
    const result = await generateImage({
      model: getAssetImageModel(target),
      prompt:
        options.mode === "adjust" && previousImage
          ? {
              images: [previousImage.bytes],
              text: prompt,
            }
          : prompt,
      aspectRatio: project.layoutSpec.canvas.aspectRatio as `${number}:${number}`,
    })
    generatedImageBytes = result.image.uint8Array
    generatedMediaType = result.image.mediaType
  } catch {
    generationSource = "local"
    generatedImageBytes = buildFallbackAssetImage(
      project,
      prompt,
      options.mode === "adjust" ? "Fallback adjusted preview" : "Fallback generated preview",
    )
    generatedMediaType = "image/svg+xml"
  }

  const savedImage = saveGeneratedAssetFile({
    worldId: project.worldId,
    kind: project.kind,
    projectId: project.id,
    mediaType: generatedMediaType,
    bytes: generatedImageBytes,
  })

  const completedJob = {
    ...job,
    output: {
      imageUrl: savedImage.url,
      imagePath: savedImage.relativePath,
      mediaType: savedImage.mediaType,
      model: getAssetImageModelId(target),
      source: generationSource,
    },
    status: "complete" as const,
    updatedAt: now(),
  }
  recordGenerationJob(workspace, completedJob)

  const updatedProject: AssetProject = {
    ...project,
    prompt,
    generatedOutput: {
      kind: project.kind,
      prompt,
      imageUrl: savedImage.url,
      imagePath: savedImage.relativePath,
      mediaType: savedImage.mediaType,
      tweaks: options.adjustments?.trim() ?? "",
      model: getAssetImageModelId(target),
    },
    status: "draft",
    updatedAt: now(),
  }
  saveAssetProject(workspace, updatedProject)

  return {
    project: updatedProject,
    job: completedJob,
  }
}
