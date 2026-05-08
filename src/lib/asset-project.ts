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

export const assetStyleGuideLibrary = {
  storybookWarm: {
    id: "storybookWarm",
    label: "Storybook Warmth",
    guide:
      "Soft gouache and colored-pencil illustration with warm edges, clear silhouettes, tactile paper grain, and restrained highlights. Keep the world approachable, readable, and print-friendly.",
  },
  editorialClean: {
    id: "editorialClean",
    label: "Editorial Clean",
    guide:
      "Crisp editorial illustration with disciplined line work, balanced negative space, flat color blocking, and subtle texture. Prioritize shape clarity and compositional discipline.",
  },
  nocturneTheatrical: {
    id: "nocturneTheatrical",
    label: "Nocturne Theatrical",
    guide:
      "Moody theatrical illustration with deep shadows, luminous accents, and gentle atmospheric depth. Keep contrast controlled so the sheet still reads clearly at thumbnail size.",
  },
} as const

export const assetStyleGuideOptions = Object.values(assetStyleGuideLibrary)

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

export function isAssetProjectImageOutput(output: AssetProjectOutput): output is AssetProjectImageOutput {
  return "imageUrl" in output || "imagePath" in output || "prompt" in output
}

export function getAssetProjectImageOutput(project?: Pick<AssetProject, "generatedOutput">) {
  if (!project) return undefined
  return isAssetProjectImageOutput(project.generatedOutput) ? project.generatedOutput : undefined
}

export function getDefaultAssetLayoutSpec(kind: AssetProjectKind): AssetLayoutSpec {
  if (kind === "character") {
    return {
      canvas: {
        orientation: "portrait",
        aspectRatio: "4:5",
        labelPlacement: "bottom",
      },
      composition:
        "Build a character reference sheet with a clear turnaround, consistent scale, and room for labels and callouts.",
      panels: [
        {
          id: "front-view",
          title: "Full-body front view",
          framing: "Head-to-toe front-facing pose centered on the canvas.",
          notes: [
            "Show the core silhouette and proportions.",
            "Keep the pose neutral so costume and shape are readable.",
          ],
        },
        {
          id: "side-view",
          title: "Side view",
          framing: "Profile pose with the body turned perpendicular to the viewer.",
          notes: [
            "Confirm depth, nose, hair, and garment profile.",
            "Keep the feet grounded and aligned to the same scale as the front view.",
          ],
        },
        {
          id: "action-pose",
          title: "Action pose",
          framing: "A dynamic but readable gesture that shows personality in motion.",
          notes: [
            "Keep the pose energetic without losing the design language.",
            "Leave space for labels or callouts near hands, tools, or accessories.",
          ],
        },
        {
          id: "expressions",
          title: "Expression strip",
          framing: "A compact strip of facial closeups and expression changes.",
          notes: [
            "Include at least three expressions.",
            "Prioritize clear emotional reads over elaborate rendering.",
          ],
        },
      ],
      annotationNotes: [
        "Label each pose clearly so the design can be reused later.",
        "Call out recurring colors, accessories, and continuity markers.",
      ],
    }
  }

  return {
      canvas: {
        orientation: "landscape",
        aspectRatio: "16:9",
        labelPlacement: "top",
      },
      composition:
        "Build a landscape reference sheet that combines establishing view, detail crop, material closeup, and spatial notes.",
    panels: [
      {
        id: "wide-view",
        title: "Wide establishing view",
        framing: "A broad scene that shows the full place and its overall mood.",
        notes: [
          "Anchor the spatial story first.",
          "Keep major landmarks visible and easy to compare to the detail crops.",
        ],
      },
      {
        id: "detail-crop",
        title: "Interior or exterior detail crop",
        framing: "A tighter crop that focuses on a memorable architectural or environmental feature.",
        notes: [
          "Use this to clarify a doorway, nook, facade, or focal object.",
          "Preserve the material logic from the wide view.",
        ],
      },
      {
        id: "material-closeup",
        title: "Material closeup",
        framing: "A texture study that isolates the dominant surface treatment.",
        notes: [
          "Show how the place feels in touch and light.",
          "Prioritize readable surface pattern over decorative clutter.",
        ],
      },
      {
        id: "spatial-notes",
        title: "Annotated spatial notes",
        framing: "A diagram-like panel with labels for scale, circulation, and key functions.",
        notes: [
          "Call out how people move through the space.",
          "Mark the important environmental anchors that keep the setting consistent.",
        ],
      },
      ],
      annotationNotes: [
        "Keep the measurements and labels subtle but legible.",
        "Use arrows or callouts only where they improve clarity.",
      ],
  }
}

export function getDefaultAssetStyleGuide(kind: AssetProjectKind) {
  return kind === "character"
    ? assetStyleGuideLibrary.storybookWarm.guide
    : assetStyleGuideLibrary.editorialClean.guide
}

export function getAssetProjectDisplayName(kind: AssetProjectKind, description: string) {
  const trimmed = description.trim()
  if (trimmed) return trimmed.split(/\s+/).slice(0, 4).join(" ")
  return kind === "character" ? "New Character Sheet" : "New Setting Sheet"
}

export function composeAssetPrompt(project: Pick<
  AssetProject,
  "name" | "kind" | "description" | "styleGuide" | "layoutSpec" | "continuityNotes"
>) {
  const panelLines = project.layoutSpec.panels.flatMap((panel, index) => [
    `${index + 1}. ${panel.title}`,
    `   Framing: ${panel.framing}`,
    ...panel.notes.map((note) => `   - ${note}`),
  ])

  return [
    project.kind === "character"
      ? `Create a polished character reference sheet for "${project.name}" that feels like a video game concept illustration sheet.`
      : `Create a polished landscape setting reference sheet for "${project.name}" that will later support page illustration composition.`,
    "",
    "Subject description:",
    project.description.trim(),
    "",
    "Illustration style guide:",
    project.styleGuide.trim(),
    "",
    "Layout and composition:",
    `- Canvas orientation: ${project.layoutSpec.canvas.orientation}`,
    `- Aspect ratio: ${project.layoutSpec.canvas.aspectRatio}`,
    `- Label placement: ${project.layoutSpec.canvas.labelPlacement}`,
    `- Composition: ${project.layoutSpec.composition}`,
    "Panel plan:",
    ...panelLines,
    "",
    "Canonical continuity constraints:",
    project.continuityNotes.trim() || "None provided.",
    "",
    project.kind === "character"
      ? [
          "Pose requirements:",
          "- Include front, side, and back full-body views with the same character scale.",
          "- Add one dynamic action pose to show personality and silhouette.",
          "- Include an expression strip or close-up face studies for emotional range.",
          "- Keep the character model consistent across every pose so the sheet reads like a reusable design reference.",
        ].join("\n")
      : [
          "Scene requirements:",
          "- Include one wide establishing shot that clearly defines the space.",
          "- Add a tighter detail crop to clarify a memorable architectural or environmental feature.",
          "- Include a material closeup so texture and surface quality can be reused later.",
          "- Add annotated spatial notes that show circulation, anchors, and scale.",
        ].join("\n"),
    "",
    "Render the result as a single, clean reference sheet image with readable labels and spacing.",
  ]
    .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
    .join("\n")
}

export function createAssetProject(input: {
  bookId: string
  worldId: string
  assetId?: string
  kind: AssetProjectKind
  description?: string
  name?: string
  styleGuide?: string
  layoutSpec?: AssetLayoutSpec
  continuityNotes?: string
}): AssetProject {
  const now = new Date().toISOString()
  const description = input.description?.trim() ?? ""
  const project: AssetProject = {
    id: `asset-project-${crypto.randomUUID()}`,
    bookId: input.bookId,
    worldId: input.worldId,
    assetId: input.assetId,
    kind: input.kind,
    status: "draft",
    name: input.name?.trim() || getAssetProjectDisplayName(input.kind, description),
    description,
    styleGuide: input.styleGuide?.trim() || getDefaultAssetStyleGuide(input.kind),
    layoutSpec: input.layoutSpec ?? getDefaultAssetLayoutSpec(input.kind),
    continuityNotes: input.continuityNotes?.trim() || "",
    prompt: "",
    generatedOutput: {
      kind: input.kind,
      prompt: "",
    },
    createdAt: now,
    updatedAt: now,
  }

  project.prompt = composeAssetPrompt(project)
  return project
}

export function createAssetProjectVersionSnapshot(project: AssetProject) {
  return {
    project,
  }
}
