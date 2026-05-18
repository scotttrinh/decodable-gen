import { generateImage, generateText } from "ai"

import {
  getAssetImageModel,
  getAssetImageModelId,
  getAssetLanguageModel,
  isMultimodalImageModel,
  type AssetImageModelTarget,
} from "@/lib/ai-config"
import {
  guessMediaTypeFromPath,
  readGeneratedAssetFile,
  saveGeneratedAssetFile,
} from "@/modules/generation/assets-fs"
import {
  type Character,
  type ImageGeneration,
  type Setting,
} from "@/modules/canon/types"
import type { Workspace } from "@/modules/workspace/facade"

import { composeDetailedPrompt } from "@/modules/canon/prompts"

function now() {
  return new Date().toISOString()
}

function buildFallbackImage(kind: "character" | "setting", name: string, prompt: string, sourceLabel: string) {
  const title = `${name} ${kind} reference`
  const safePrompt = prompt.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  const safeSource = sourceLabel.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  const viewBoxWidth = kind === "character" ? 1200 : 1600
  const viewBoxHeight = kind === "character" ? 1500 : 900
  const innerWidth = viewBoxWidth - 96
  const innerHeight = viewBoxHeight - 96
  const markup = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxWidth} ${viewBoxHeight}">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#f7f2ea" />
          <stop offset="100%" stop-color="#e8eef3" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)" />
      <rect x="48" y="48" width="${innerWidth}" height="${innerHeight}" rx="32" fill="rgba(255,255,255,0.74)" stroke="#c4c9cf" stroke-width="3" />
      <text x="80" y="128" fill="#1f2937" font-size="42" font-family="Arial, Helvetica, sans-serif" font-weight="700">${title}</text>
      <text x="80" y="180" fill="#4b5563" font-size="24" font-family="Arial, Helvetica, sans-serif">${safeSource}</text>
      <text x="80" y="260" fill="#111827" font-size="26" font-family="Arial, Helvetica, sans-serif">${safePrompt}</text>
    </svg>
  `
  return new TextEncoder().encode(markup)
}

function createImageGeneration(
  workspace: Workspace,
  input: {
    worldId: string
    subjectKind: "character" | "setting"
    subjectId: string
    prompt: string
    adjustments?: string
    parentGenerationId?: string
    imageUrl?: string
    imagePath?: string
    mediaType?: string
    model: string
    source: ImageGeneration["source"]
  },
) {
  const generation: ImageGeneration = {
    id: `image-generation-${crypto.randomUUID()}`,
    worldId: input.worldId,
    subjectKind: input.subjectKind,
    subjectId: input.subjectId,
    prompt: input.prompt,
    adjustments: input.adjustments?.trim() || undefined,
    parentGenerationId: input.parentGenerationId,
    imageUrl: input.imageUrl,
    imagePath: input.imagePath,
    mediaType: input.mediaType,
    model: input.model,
    source: input.source,
    createdAt: now(),
  }
  return workspace.imageGenerations.upsert(generation)
}

export function createCharacter(
  workspace: Workspace,
  input: {
    worldId: string
    name?: string
    description?: string
    visualNotes?: string
    continuityNotes?: string
  },
): Character {
  workspace.ensureSeeded()
  const timestamp = now()
  const character: Character = {
    id: `character-${crypto.randomUUID()}`,
    worldId: input.worldId,
    name: input.name?.trim() || "Untitled Character",
    description: input.description?.trim() || "",
    visualNotes: input.visualNotes?.trim() || "",
    continuityNotes: input.continuityNotes?.trim() || "",
    referenceImageUrl: undefined,
    referenceImageGenerationId: undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
  return workspace.characters.upsert(character)
}

export function createSetting(
  workspace: Workspace,
  input: {
    worldId: string
    name?: string
    description?: string
    sensoryNotes?: string
    continuityNotes?: string
  },
): Setting {
  workspace.ensureSeeded()
  const timestamp = now()
  const setting: Setting = {
    id: `setting-${crypto.randomUUID()}`,
    worldId: input.worldId,
    name: input.name?.trim() || "Untitled Setting",
    description: input.description?.trim() || "",
    sensoryNotes: input.sensoryNotes?.trim() || "",
    continuityNotes: input.continuityNotes?.trim() || "",
    referenceImageUrl: undefined,
    referenceImageGenerationId: undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
  return workspace.settings.upsert(setting)
}

export function updateCharacter(
  workspace: Workspace,
  characterId: string,
  patch: Partial<Character>,
) {
  const character = workspace.characters.find(characterId)
  if (!character) throw new Error(`Character ${characterId} not found`)
  return workspace.characters.upsert({
    ...character,
    ...patch,
    updatedAt: now(),
  })
}

export function updateSetting(
  workspace: Workspace,
  settingId: string,
  patch: Partial<Setting>,
) {
  const setting = workspace.settings.find(settingId)
  if (!setting) throw new Error(`Setting ${settingId} not found`)
  return workspace.settings.upsert({
    ...setting,
    ...patch,
    updatedAt: now(),
  })
}

function resolveSubject(workspace: Workspace, subjectKind: "character" | "setting", subjectId: string) {
  if (subjectKind === "character") {
    const character = workspace.characters.find(subjectId)
    if (!character) throw new Error(`Character ${subjectId} not found`)
    return character
  }
  const setting = workspace.settings.find(subjectId)
  if (!setting) throw new Error(`Setting ${subjectId} not found`)
  return setting
}

export async function generateCharacterImage(
  workspace: Workspace,
  characterId: string,
  options: {
    adjustments?: string
    promote?: boolean
    mode?: "generate" | "adjust"
    name?: string
    description?: string
    visualNotes?: string
    continuityNotes?: string
  } = {},
) {
  const character = resolveSubject(workspace, "character", characterId) as Character
  const world = workspace.worlds.find(character.worldId)
  const prompt = composeDetailedPrompt({
    kind: "character",
    name: options.name ?? character.name,
    description: options.description ?? character.description,
    styleGuide:
      world?.styleGuide ??
      "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
    continuityNotes: options.continuityNotes ?? character.continuityNotes,
    visualNotes: options.visualNotes ?? character.visualNotes,
  })
  const target: AssetImageModelTarget = "asset-character"
  const referenceGenerationId = character.referenceImageGenerationId
  const previousGeneration =
    options.mode === "adjust" && referenceGenerationId
      ? workspace.imageGenerations.find(referenceGenerationId)
      : undefined
  const shouldPromote = options.mode !== "adjust" && (options.promote ?? !referenceGenerationId)

  let generatedImageBytes: Uint8Array | undefined
  let mediaType = "image/png"
  let source: ImageGeneration["source"] = "ai-gateway"

  const modelId = getAssetImageModelId(target)

  try {
    if (isMultimodalImageModel(modelId)) {
      const adjustmentText = options.adjustments?.trim() ? `\n\nAdjustment notes:\n${options.adjustments.trim()}` : ""
      const fullPrompt = `${prompt}${adjustmentText}`.trim()
      const previousImage =
        options.mode === "adjust" && previousGeneration?.imagePath
          ? readGeneratedAssetFile(previousGeneration.imagePath)
          : undefined

      const result = await generateText({
        model: getAssetLanguageModel(target),
        messages: [
          {
            role: "user",
            content: previousImage
              ? [
                  { type: "text", text: fullPrompt },
                  {
                    type: "image",
                    image: previousImage.bytes,
                    mediaType:
                      previousGeneration?.mediaType ?? guessMediaTypeFromPath(previousImage.filePath),
                  },
                ]
              : fullPrompt,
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
          options.mode === "adjust" && previousGeneration?.imagePath
            ? {
                images: [readGeneratedAssetFile(previousGeneration.imagePath)?.bytes ?? new Uint8Array()],
                text: `${prompt}\n\nAdjustment notes:\n${options.adjustments?.trim() || ""}`,
              }
            : `${prompt}\n\nAdjustment notes:\n${options.adjustments?.trim() || ""}`.trim(),
        aspectRatio: "4:5",
        size: "1920x2400",
      })
      generatedImageBytes = result.image.uint8Array
      mediaType = result.image.mediaType
    }
  } catch (error) {
    console.error("[generateCharacterImage] failed:", error)
    source = "local-fallback"
    generatedImageBytes = buildFallbackImage(
      "character",
      options.name ?? character.name,
      prompt,
      "Fallback character preview",
    )
    mediaType = "image/svg+xml"
  }

  if (!generatedImageBytes) {
    generatedImageBytes = buildFallbackImage(
      "character",
      options.name ?? character.name,
      prompt,
      "Fallback character preview",
    )
    mediaType = "image/svg+xml"
  }

  const savedImage =
    generatedImageBytes &&
    saveGeneratedAssetFile({
      worldId: character.worldId,
      kind: "character",
      projectId: character.id,
      mediaType,
      bytes: generatedImageBytes,
    })

  const generation = createImageGeneration(workspace, {
    worldId: character.worldId,
    subjectKind: "character",
    subjectId: character.id,
    prompt,
    adjustments: options.adjustments,
    parentGenerationId: previousGeneration?.id,
    imageUrl: savedImage?.url,
    imagePath: savedImage?.relativePath,
    mediaType: savedImage?.mediaType,
    model: getAssetImageModelId(target),
    source,
  })

  if (options.mode === "adjust") {
    return workspace.characters.upsert({
      ...character,
      updatedAt: now(),
    })
  }

  return workspace.characters.upsert({
    ...character,
    referenceImageUrl: shouldPromote ? savedImage?.url ?? character.referenceImageUrl : character.referenceImageUrl,
    referenceImageGenerationId: shouldPromote ? generation.id : character.referenceImageGenerationId,
    updatedAt: now(),
  })
}

export async function generateSettingImage(
  workspace: Workspace,
  settingId: string,
  options: {
    adjustments?: string
    promote?: boolean
    mode?: "generate" | "adjust"
    name?: string
    description?: string
    sensoryNotes?: string
    continuityNotes?: string
  } = {},
) {
  const setting = resolveSubject(workspace, "setting", settingId) as Setting
  const world = workspace.worlds.find(setting.worldId)
  const prompt = composeDetailedPrompt({
    kind: "setting",
    name: options.name ?? setting.name,
    description: options.description ?? setting.description,
    styleGuide:
      world?.styleGuide ??
      "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
    continuityNotes: options.continuityNotes ?? setting.continuityNotes,
    visualNotes: options.sensoryNotes ?? setting.sensoryNotes,
  })
  const target: AssetImageModelTarget = "asset-setting"
  const referenceGenerationId = setting.referenceImageGenerationId
  const previousGeneration =
    options.mode === "adjust" && referenceGenerationId
      ? workspace.imageGenerations.find(referenceGenerationId)
      : undefined
  const shouldPromote = options.mode !== "adjust" && (options.promote ?? !referenceGenerationId)

  let generatedImageBytes: Uint8Array | undefined
  let mediaType = "image/png"
  let source: ImageGeneration["source"] = "ai-gateway"

  const modelId = getAssetImageModelId(target)

  try {
    if (isMultimodalImageModel(modelId)) {
      const adjustmentText = options.adjustments?.trim() ? `\n\nAdjustment notes:\n${options.adjustments.trim()}` : ""
      const fullPrompt = `${prompt}${adjustmentText}`.trim()
      const previousImage =
        options.mode === "adjust" && previousGeneration?.imagePath
          ? readGeneratedAssetFile(previousGeneration.imagePath)
          : undefined

      const result = await generateText({
        model: getAssetLanguageModel(target),
        messages: [
          {
            role: "user",
            content: previousImage
              ? [
                  { type: "text", text: fullPrompt },
                  {
                    type: "image",
                    image: previousImage.bytes,
                    mediaType:
                      previousGeneration?.mediaType ?? guessMediaTypeFromPath(previousImage.filePath),
                  },
                ]
              : fullPrompt,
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
          options.mode === "adjust" && previousGeneration?.imagePath
            ? {
                images: [readGeneratedAssetFile(previousGeneration.imagePath)?.bytes ?? new Uint8Array()],
                text: `${prompt}\n\nAdjustment notes:\n${options.adjustments?.trim() || ""}`,
              }
            : `${prompt}\n\nAdjustment notes:\n${options.adjustments?.trim() || ""}`.trim(),
        aspectRatio: "16:9",
        size: "2560x1440",
      })
      generatedImageBytes = result.image.uint8Array
      mediaType = result.image.mediaType
    }
  } catch (error) {
    console.error("[generateSettingImage] failed:", error)
    source = "local-fallback"
    generatedImageBytes = buildFallbackImage(
      "setting",
      options.name ?? setting.name,
      prompt,
      "Fallback setting preview",
    )
    mediaType = "image/svg+xml"
  }

  if (!generatedImageBytes) {
    generatedImageBytes = buildFallbackImage(
      "setting",
      options.name ?? setting.name,
      prompt,
      "Fallback setting preview",
    )
    mediaType = "image/svg+xml"
  }

  const savedImage =
    generatedImageBytes &&
    saveGeneratedAssetFile({
      worldId: setting.worldId,
      kind: "setting",
      projectId: setting.id,
      mediaType,
      bytes: generatedImageBytes,
    })

  const generation = createImageGeneration(workspace, {
    worldId: setting.worldId,
    subjectKind: "setting",
    subjectId: setting.id,
    prompt,
    adjustments: options.adjustments,
    parentGenerationId: previousGeneration?.id,
    imageUrl: savedImage?.url,
    imagePath: savedImage?.relativePath,
    mediaType: savedImage?.mediaType,
    model: getAssetImageModelId(target),
    source,
  })

  if (options.mode === "adjust") {
    return workspace.settings.upsert({
      ...setting,
      updatedAt: now(),
    })
  }

  return workspace.settings.upsert({
    ...setting,
    referenceImageUrl: shouldPromote ? savedImage?.url ?? setting.referenceImageUrl : setting.referenceImageUrl,
    referenceImageGenerationId: shouldPromote ? generation.id : setting.referenceImageGenerationId,
    updatedAt: now(),
  })
}

export function setCharacterReferenceImage(workspace: Workspace, characterId: string, generationId: string) {
  const character = resolveSubject(workspace, "character", characterId) as Character
  const generation = workspace.imageGenerations.find(generationId)
  if (!generation || generation.subjectKind !== "character" || generation.subjectId !== characterId) {
    throw new Error(`Image generation ${generationId} not found for character ${characterId}`)
  }
  return workspace.characters.upsert({
    ...character,
    referenceImageUrl: generation.imageUrl ?? character.referenceImageUrl,
    referenceImageGenerationId: generation.id,
    updatedAt: now(),
  })
}

export function setSettingReferenceImage(workspace: Workspace, settingId: string, generationId: string) {
  const setting = resolveSubject(workspace, "setting", settingId) as Setting
  const generation = workspace.imageGenerations.find(generationId)
  if (!generation || generation.subjectKind !== "setting" || generation.subjectId !== settingId) {
    throw new Error(`Image generation ${generationId} not found for setting ${settingId}`)
  }
  return workspace.settings.upsert({
    ...setting,
    referenceImageUrl: generation.imageUrl ?? setting.referenceImageUrl,
    referenceImageGenerationId: generation.id,
    updatedAt: now(),
  })
}
