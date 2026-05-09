import { z } from "zod"

export const assetLayoutSpecSchema = z.object({
  canvas: z.object({
    orientation: z.enum(["portrait", "landscape"]),
    aspectRatio: z.string(),
    labelPlacement: z.enum(["top", "bottom", "none"]),
  }),
  composition: z.string(),
  panels: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      framing: z.string(),
      notes: z.array(z.string()),
    }),
  ),
  annotationNotes: z.array(z.string()),
})

export type AssetLayoutSpec = z.infer<typeof assetLayoutSpecSchema>

export const defaultCharacterLayout: AssetLayoutSpec = {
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

export const defaultSettingLayout: AssetLayoutSpec = {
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

export function composeDetailedPrompt(input: {
  kind: "character" | "setting"
  name: string
  description: string
  styleGuide: string
  continuityNotes: string
  visualNotes?: string // or sensoryNotes for setting
  layoutSpec?: AssetLayoutSpec
}) {
  const layout = input.layoutSpec ?? (input.kind === "character" ? defaultCharacterLayout : defaultSettingLayout)
  
  const panelLines = layout.panels.flatMap((panel, index) => [
    `${index + 1}. ${panel.title}`,
    `   Framing: ${panel.framing}`,
    ...panel.notes.map((note) => `   - ${note}`),
  ])

  const subjectNotes = input.visualNotes || ""

  return [
    input.kind === "character"
      ? `Create a polished character reference sheet for "${input.name}" that feels like a video game concept illustration sheet.`
      : `Create a polished landscape setting reference sheet for "${input.name}" that will later support page illustration composition.`,
    "",
    "Subject description:",
    input.description.trim(),
    "",
    subjectNotes ? `${input.kind === "character" ? "Visual" : "Sensory"} notes:` : "",
    subjectNotes ? subjectNotes.trim() : "",
    subjectNotes ? "" : "",
    "Illustration style guide:",
    input.styleGuide.trim(),
    "",
    "Layout and composition:",
    `- Canvas orientation: ${layout.canvas.orientation}`,
    `- Aspect ratio: ${layout.canvas.aspectRatio}`,
    `- Label placement: ${layout.canvas.labelPlacement}`,
    `- Composition: ${layout.composition}`,
    "Panel plan:",
    ...panelLines,
    "",
    "Canonical continuity constraints:",
    input.continuityNotes.trim() || "None provided.",
    "",
    input.kind === "character"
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
