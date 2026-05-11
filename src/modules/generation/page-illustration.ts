import { generateImage, generateText } from "ai"

import {
  getAssetImageModel,
  getAssetImageModelId,
  getAssetLanguageModel,
  isMultimodalImageModel,
} from "@/lib/ai-config"
import {
  guessMediaTypeFromPath,
  readGeneratedAssetFile,
  saveGeneratedAssetFile,
} from "@/modules/generation/assets-fs"
import { getReferenceImageGenerationId } from "@/modules/canon/types"
import type { Illustration } from "@/modules/generation/types"
import type { Workspace } from "@/modules/workspace/facade"

function now() {
  return new Date().toISOString()
}

function buildPageFallbackImage(prompt: string) {
  const safePrompt = prompt.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  const markup = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 1024">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#f7f2ea" />
          <stop offset="100%" stop-color="#e8eef3" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)" />
      <rect x="48" y="48" width="1440" height="928" rx="32" fill="rgba(255,255,255,0.74)" stroke="#c4c9cf" stroke-width="3" />
      <text x="80" y="128" fill="#1f2937" font-size="42" font-family="Arial, Helvetica, sans-serif" font-weight="700">Page Illustration</text>
      <text x="80" y="180" fill="#4b5563" font-size="24" font-family="Arial, Helvetica, sans-serif">Fallback preview</text>
      <text x="80" y="260" fill="#111827" font-size="26" font-family="Arial, Helvetica, sans-serif">${safePrompt}</text>
    </svg>
  `
  return new TextEncoder().encode(markup)
}

export async function generatePageIllustration(
  workspace: Workspace,
  pageId: string,
  bookId: string,
  options: { prompt?: string } = {},
): Promise<Illustration> {
  const page = workspace.pages.find(pageId)
  if (!page) throw new Error(`Page ${pageId} not found`)

  const world = workspace.worlds.find(page.worldId)
  const styleGuide = world?.styleGuide ?? "Soft gouache, clear silhouettes, and cozy print-friendly composition."

  const selectedCharacters = page.characterIds
    .map((id) => workspace.characters.find(id))
    .filter((c): c is NonNullable<typeof c> => c != null)

  const selectedSettings = page.settingIds
    .map((id) => workspace.settings.find(id))
    .filter((s): s is NonNullable<typeof s> => s != null)

  const basePrompt = options.prompt ?? page.illustrationPrompt

  const characterLines = selectedCharacters.map((c) => `${c.name}: ${c.description}`)
  const settingLines = [
    ...selectedSettings.map((s) => `${s.name}: ${s.description}${s.sensoryNotes ? ` | ${s.sensoryNotes}` : ""}`),
    page.settingDescription ? `Additional setting: ${page.settingDescription}` : "",
  ].filter(Boolean)

  // Collect reference images from characters and settings before composing the prompt
  // so the prompt can mention them when present
  const imageParts: { bytes: Uint8Array; mediaType: string }[] = []

  for (const character of selectedCharacters) {
    const referenceGenerationId = getReferenceImageGenerationId(character)
    if (referenceGenerationId) {
      const gen = workspace.imageGenerations.find(referenceGenerationId)
      if (gen?.imagePath) {
        const file = readGeneratedAssetFile(gen.imagePath)
        if (file) {
          imageParts.push({
            bytes: file.bytes,
            mediaType: gen.mediaType ?? guessMediaTypeFromPath(file.filePath),
          })
        }
      }
    }
  }

  for (const setting of selectedSettings) {
    const referenceGenerationId = getReferenceImageGenerationId(setting)
    if (referenceGenerationId) {
      const gen = workspace.imageGenerations.find(referenceGenerationId)
      if (gen?.imagePath) {
        const file = readGeneratedAssetFile(gen.imagePath)
        if (file) {
          imageParts.push({
            bytes: file.bytes,
            mediaType: gen.mediaType ?? guessMediaTypeFromPath(file.filePath),
          })
        }
      }
    }
  }

  const composedPrompt = [
    "Create a full-bleed page illustration for a printed children's book. The image should be age-appropriate, warm, and inviting — suitable for young readers. Prioritize clear, readable composition with expressive characters and a strong sense of place. The illustration should work as a single self-contained spread, not a reference sheet.",
    `Scene: ${basePrompt}`,
    `Illustration style: ${styleGuide}`,
    characterLines.length > 0 ? `Characters in scene:\n${characterLines.join("\n")}` : "",
    settingLines.length > 0 ? `Setting:\n${settingLines.join("\n")}` : "",
    imageParts.length > 0
      ? `Reference images are attached showing the canonical appearance of the characters and/or settings above. Keep their visual design — proportions, colors, and key features — consistent with those references in this illustration.`
      : "",
    "Render as a single finished illustration with no labels, annotations, or panel borders.",
  ]
    .filter(Boolean)
    .join("\n\n")

  const target = "page-illustration" as const
  let generatedImageBytes: Uint8Array | undefined
  let mediaType = "image/png"
  let source: "ai-gateway" | "local-fallback" = "ai-gateway"

  const modelId = getAssetImageModelId(target)

  try {
    if (isMultimodalImageModel(modelId)) {
      const result = await generateText({
        model: getAssetLanguageModel(target),
        messages: [
          {
            role: "user",
            content:
              imageParts.length > 0
                ? [
                    { type: "text", text: composedPrompt },
                    ...imageParts.map((p) => ({
                      type: "image" as const,
                      image: p.bytes,
                      mediaType: p.mediaType,
                    })),
                  ]
                : composedPrompt,
          },
        ],
        providerOptions: {
          google: {
            responseModalities: ["TEXT", "IMAGE"],
            thinkingConfig: { thinkingLevel: "high" },
          },
        },
      })
      const imageFile = result.files?.find((f) => f.mediaType?.startsWith("image/"))
      if (imageFile) {
        generatedImageBytes = imageFile.uint8Array
        mediaType = imageFile.mediaType
      }
    } else {
      const result = await generateImage({
        model: getAssetImageModel(target),
        prompt:
          imageParts.length > 0
            ? { images: imageParts.map((p) => p.bytes), text: composedPrompt }
            : composedPrompt,
        aspectRatio: "4:3",
        size: "2560x1920",
      })
      generatedImageBytes = result.image.uint8Array
      mediaType = result.image.mediaType
    }
  } catch (error) {
    console.error("[page-illustration] generation failed:", error)
    source = "local-fallback"
    generatedImageBytes = buildPageFallbackImage(basePrompt)
    mediaType = "image/svg+xml"
  }

  if (!generatedImageBytes) {
    source = "local-fallback"
    generatedImageBytes = buildPageFallbackImage(basePrompt)
    mediaType = "image/svg+xml"
  }

  const savedImage = saveGeneratedAssetFile({
    worldId: page.worldId,
    kind: "page",
    projectId: pageId,
    mediaType,
    bytes: generatedImageBytes,
  })

  return workspace.illustrations.upsert({
    id: `illustration-${crypto.randomUUID()}`,
    bookId,
    pageId,
    prompt: composedPrompt,
    assetUrl: savedImage.url,
    imagePath: savedImage.relativePath,
    mediaType: savedImage.mediaType,
    model: getAssetImageModelId(target),
    source,
    status: "generated",
    updatedAt: now(),
  })
}
