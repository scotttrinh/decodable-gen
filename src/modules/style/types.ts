import { z } from "zod"

const isoTimestampSchema = z.string().datetime()

export const styleSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  promptSnippet: z.string(), // This would be what gets inserted into the prompt
  imageUrl: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export type Style = z.infer<typeof styleSchema>
