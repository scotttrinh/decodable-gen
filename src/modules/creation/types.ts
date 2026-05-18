import { z } from "zod"

import { readingLevelSchema } from "@/modules/book/types"
import { characterSchema, settingSchema } from "@/modules/canon/types"
import { worldSchema } from "@/modules/world/types"

const isoTimestampSchema = z.string().datetime()

export const creationCommandSchema = z.object({
  id: z.string(),
  kind: z.enum(["world-forge", "story-forge"]),
  prompt: z.string(),
  options: z.record(z.string(), z.unknown()),
  status: z.enum(["running", "completed", "failed"]),
  sourceJobIds: z.array(z.string()),
  result: z.record(z.string(), z.unknown()).optional(),
  error: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const creationEventSchema = z.object({
  id: z.string(),
  commandId: z.string(),
  type: z.string(),
  subject: z
    .object({
      type: z.enum(["world", "book", "character", "setting", "page", "command"]),
      id: z.string(),
    })
    .optional(),
  payload: z.record(z.string(), z.unknown()),
  createdAt: isoTimestampSchema,
})

export const worldPlanDensitySchema = z.enum(["light", "balanced", "rich"])

export const forgeCharacterSchema = characterSchema.omit({
  referenceImageUrl: true,
  referenceImageGenerationId: true,
  createdAt: true,
  updatedAt: true,
})

export const forgeSettingSchema = settingSchema.omit({
  referenceImageUrl: true,
  referenceImageGenerationId: true,
  createdAt: true,
  updatedAt: true,
})

export const worldPlanSchema = z.object({
  jobId: z.string(),
  prompt: z.string(),
  density: worldPlanDensitySchema,
  world: worldSchema.omit({ createdAt: true, updatedAt: true }),
  characters: z.array(forgeCharacterSchema),
  settings: z.array(forgeSettingSchema),
})

export const generateWorldPlanInputSchema = z.object({
  prompt: z.string().min(1),
  workingName: z.string().optional(),
  density: worldPlanDensitySchema.default("balanced"),
})

export const acceptWorldPlanInputSchema = z.object({
  plan: worldPlanSchema,
  acceptedCharacterIds: z.array(z.string()),
  acceptedSettingIds: z.array(z.string()),
})

export const outlineBeatSchema = z.object({
  id: z.string(),
  order: z.number().int().min(1),
  title: z.string(),
  summary: z.string(),
  characterIds: z.array(z.string()),
  settingIds: z.array(z.string()),
})

export const bookPlanSchema = z.object({
  jobId: z.string(),
  prompt: z.string(),
  worldId: z.string(),
  book: z.object({
    title: z.string(),
    subtitle: z.string(),
    summary: z.string(),
    readingLevel: readingLevelSchema,
    phonicsFocus: z.array(z.string()),
    vocabularyFocus: z.array(z.string()),
    targetPageCount: z.number().int().min(4),
  }),
  selectedCharacterIds: z.array(z.string()),
  selectedSettingIds: z.array(z.string()),
  proposedCharacters: z.array(forgeCharacterSchema),
  proposedSettings: z.array(forgeSettingSchema),
  outline: z.array(outlineBeatSchema),
})

export const generateBookPlanInputSchema = z.object({
  prompt: z.string().min(1),
  worldId: z.string().min(1),
  readingLevel: readingLevelSchema,
  targetPageCount: z.coerce.number().int().min(4),
  ogFocusIds: z.array(z.string()).default([]),
  manualPhonics: z.array(z.string()).default([]),
  manualVocabulary: z.array(z.string()).default([]),
  mustIncludeCharacterIds: z.array(z.string()).default([]),
  mustIncludeSettingIds: z.array(z.string()).default([]),
})

export const acceptBookPlanInputSchema = z.object({
  plan: bookPlanSchema,
  acceptedProposedCharacterIds: z.array(z.string()),
  acceptedProposedSettingIds: z.array(z.string()),
})

export type CreationCommand = z.infer<typeof creationCommandSchema>
export type CreationEvent = z.infer<typeof creationEventSchema>
export type WorldPlan = z.infer<typeof worldPlanSchema>
export type BookPlan = z.infer<typeof bookPlanSchema>
