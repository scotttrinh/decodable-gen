import { z } from "zod"

export const assetProjectKindValues = ["character", "setting"] as const
export const assetProjectStatusValues = ["draft", "published"] as const
export const assetCanvasOrientationValues = ["portrait", "landscape"] as const
export const assetLayoutLabelPlacementValues = ["top", "bottom", "inline"] as const

export const assetProjectKindSchema = z.enum(assetProjectKindValues)
export const assetProjectStatusSchema = z.enum(assetProjectStatusValues)
export const assetCanvasOrientationSchema = z.enum(assetCanvasOrientationValues)
export const assetLayoutLabelPlacementSchema = z.enum(assetLayoutLabelPlacementValues)

const isoTimestampSchema = z.string().datetime()

export const assetLayoutPanelSchema = z.object({
  id: z.string(),
  title: z.string(),
  framing: z.string(),
  notes: z.array(z.string()),
})

export const assetLayoutSpecSchema = z.object({
  canvas: z.object({
    orientation: assetCanvasOrientationSchema,
    aspectRatio: z.string(),
    labelPlacement: assetLayoutLabelPlacementSchema,
  }),
  composition: z.string(),
  panels: z.array(assetLayoutPanelSchema).min(1),
  annotationNotes: z.array(z.string()),
})

export const assetProjectOutputPanelSchema = z.object({
  id: z.string(),
  title: z.string(),
  framing: z.string(),
  notes: z.array(z.string()),
})

export const assetProjectLegacyOutputSchema = z.object({
  title: z.string(),
  summary: z.string(),
  kind: assetProjectKindSchema,
  canvas: z.object({
    orientation: assetCanvasOrientationSchema,
    aspectRatio: z.string(),
    labelPlacement: assetLayoutLabelPlacementSchema,
  }),
  panels: z.array(assetProjectOutputPanelSchema),
  annotations: z.array(z.string()),
})

export const assetProjectImageOutputSchema = z.object({
  kind: assetProjectKindSchema,
  prompt: z.string(),
  imageUrl: z.string().optional(),
  imagePath: z.string().optional(),
  mediaType: z.string().optional(),
  tweaks: z.string().optional(),
  model: z.string().optional(),
})

export const assetProjectOutputSchema = z.union([
  assetProjectLegacyOutputSchema,
  assetProjectImageOutputSchema,
])

export const assetProjectSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  worldId: z.string(),
  assetId: z.string().optional(),
  kind: assetProjectKindSchema,
  status: assetProjectStatusSchema.default("draft"),
  name: z.string(),
  description: z.string(),
  styleGuide: z.string(),
  layoutSpec: assetLayoutSpecSchema,
  continuityNotes: z.string(),
  prompt: z.string(),
  generatedOutput: assetProjectOutputSchema,
  latestVersionId: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const assetProjectVersionSchema = z.object({
  id: z.string(),
  assetProjectId: z.string(),
  bookId: z.string(),
  worldId: z.string(),
  kind: assetProjectKindSchema,
  label: z.string(),
  locked: z.boolean(),
  snapshot: z.object({
    project: assetProjectSchema,
  }),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export type AssetProjectKind = z.infer<typeof assetProjectKindSchema>
export type AssetProjectStatus = z.infer<typeof assetProjectStatusSchema>
export type AssetLayoutSpec = z.infer<typeof assetLayoutSpecSchema>
export type AssetProject = z.infer<typeof assetProjectSchema>
export type AssetProjectVersion = z.infer<typeof assetProjectVersionSchema>
export type AssetProjectOutput = z.infer<typeof assetProjectOutputSchema>
export type AssetProjectImageOutput = z.infer<typeof assetProjectImageOutputSchema>
