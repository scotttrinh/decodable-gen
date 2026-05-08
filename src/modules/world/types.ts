import { z } from "zod"

const isoTimestampSchema = z.string().datetime()

export const worldSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  tagline: z.string().optional(),
  genre: z.string().optional(),
  audience: z.string().optional(),
  styleGuide: z.string().optional(),
  canonNotes: z.string().optional(),
  coverImageUrl: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export type World = z.infer<typeof worldSchema>
