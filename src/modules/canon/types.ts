import { z } from "zod"

const isoTimestampSchema = z.string().datetime()

export const canonScopeSchema = z.enum(["book", "global"])
export type CanonScope = z.infer<typeof canonScopeSchema>

export const characterSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  worldId: z.string(),
  scope: canonScopeSchema,
  name: z.string(),
  role: z.string(),
  description: z.string(),
  visualNotes: z.string(),
  continuityNotes: z.string(),
  referenceImageUrl: z.string().optional(),
  updatedAt: isoTimestampSchema,
})

export const settingSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  worldId: z.string(),
  scope: canonScopeSchema,
  name: z.string(),
  description: z.string(),
  sensoryNotes: z.string(),
  referenceImageUrl: z.string().optional(),
  updatedAt: isoTimestampSchema,
})

export type Character = z.infer<typeof characterSchema>
export type Setting = z.infer<typeof settingSchema>
