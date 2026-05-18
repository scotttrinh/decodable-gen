import { z } from "zod"

const isoTimestampSchema = z.string().datetime()

export const generationStepValues = [
  "spec",
  "outline",
  "characters",
  "settings",
  "pages",
  "illustrations",
  "finalize",
] as const

export const generationStepSchema = z.enum(generationStepValues)
export type GenerationStep = z.infer<typeof generationStepSchema>

export const generationSubjectSchema = z.object({
  type: z.enum(["world", "book", "character", "setting", "page"]),
  id: z.string(),
})

export const generationJobKindSchema = z
  .string()
  .min(1)
  .or(generationStepSchema)

export const illustrationSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  pageId: z.string(),
  prompt: z.string(),
  assetUrl: z.string().optional(),
  imagePath: z.string().optional(),
  mediaType: z.string().optional(),
  model: z.string().default(""),
  source: z.enum(["ai-gateway", "local-fallback"]).optional(),
  status: z.enum(["queued", "generated"]),
  updatedAt: isoTimestampSchema,
})

const generationJobBaseSchema = z.object({
  id: z.string(),
  kind: generationJobKindSchema,
  subject: generationSubjectSchema.optional(),
  bookId: z.string().optional(),
  step: generationStepSchema.optional(),
  model: z.string(),
  prompt: z.string(),
  parameters: z.record(z.string(), z.unknown()),
  output: z.unknown(),
  status: z.enum(["queued", "running", "complete", "failed"]),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const generationJobSchema = z.preprocess((input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input
  const raw = input as Record<string, unknown>
  const rawStep = typeof raw.step === "string" ? raw.step : undefined
  const step = rawStep === "asset-sheet" ? "illustrations" : rawStep
  const bookId = typeof raw.bookId === "string" ? raw.bookId : undefined
  return {
    ...raw,
    kind: typeof raw.kind === "string" ? raw.kind : step ?? "generation",
    step,
    subject:
      raw.subject && typeof raw.subject === "object"
        ? raw.subject
        : bookId
          ? { type: "book", id: bookId }
          : undefined,
  }
}, generationJobBaseSchema)

export type Illustration = z.infer<typeof illustrationSchema>
export type GenerationJob = z.infer<typeof generationJobSchema>
