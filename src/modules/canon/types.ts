import { z } from "zod"

const isoTimestampSchema = z.string().datetime()

export const characterSchema = z.object({
  id: z.string(),
  worldId: z.string(),
  name: z.string(),
  description: z.string(),
  role: z.string().optional(),
  visualNotes: z.string(),
  continuityNotes: z.string(),
  referenceImageUrl: z.string().optional(),
  referenceImageGenerationId: z.string().optional(),
  // Legacy alias retained for backward compatibility with older JSONL payloads.
  latestImageGenerationId: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const settingSchema = z.object({
  id: z.string(),
  worldId: z.string(),
  name: z.string(),
  description: z.string(),
  sensoryNotes: z.string(),
  continuityNotes: z.string(),
  referenceImageUrl: z.string().optional(),
  referenceImageGenerationId: z.string().optional(),
  // Legacy alias retained for backward compatibility with older JSONL payloads.
  latestImageGenerationId: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const imageGenerationSchema = z.object({
  id: z.string(),
  worldId: z.string(),
  subjectKind: z.enum(["character", "setting"]),
  subjectId: z.string(),
  prompt: z.string(),
  adjustments: z.string().optional(),
  parentGenerationId: z.string().optional(),
  imageUrl: z.string().optional(),
  imagePath: z.string().optional(),
  mediaType: z.string().optional(),
  model: z.string(),
  source: z.enum(["ai-gateway", "local-fallback"]),
  createdAt: isoTimestampSchema,
})

export type Character = z.infer<typeof characterSchema>
export type Setting = z.infer<typeof settingSchema>
export type ImageGeneration = z.infer<typeof imageGenerationSchema>

export type ReferenceImageGenerationPointer = {
  referenceImageGenerationId?: string
  latestImageGenerationId?: string
}

export function getReferenceImageGenerationId(subject: ReferenceImageGenerationPointer) {
  return subject.referenceImageGenerationId ?? subject.latestImageGenerationId
}
