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

export type Illustration = z.infer<typeof illustrationSchema>
export type GenerationJob = z.infer<typeof generationJobSchema>
