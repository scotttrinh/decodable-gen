import { generateImage } from "ai"

import {
  getAssetImageModel,
  getAssetImageModelId,
  type AssetImageModelTarget,
} from "@/lib/ai-config"
import { readGeneratedAssetFile, saveGeneratedAssetFile } from "@/modules/generation/assets-fs"
import type { Character, ImageGeneration, Setting } from "@/modules/canon/types"
import type { Workspace } from "@/modules/workspace/facade"

import { composeDetailedPrompt } from "@/modules/canon/prompts"

function now() {
  return new Date().toISOString()
}

function buildCharacterPrompt(character: Character) {
  return composeDetailedPrompt({
    kind: "character",
    name: character.name,
    description: character.description,
    styleGuide: character.styleGuide ?? "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
    continuityNotes: character.continuityNotes,
    visualNotes: character.visualNotes,
  })
}

function buildSettingPrompt(setting: Setting) {
  return composeDetailedPrompt({
    kind: "setting",
    name: setting.name,
    description: setting.description,
    styleGuide: setting.styleGuide ?? "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
    continuityNotes: setting.continuityNotes,
    visualNotes: setting.sensoryNotes,
  })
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
    styleGuide?: string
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
    styleGuide: input.styleGuide?.trim() || undefined,
    referenceImageUrl: undefined,
    latestImageGenerationId: undefined,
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
    styleGuide?: string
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
    styleGuide: input.styleGuide?.trim() || undefined,
    referenceImageUrl: undefined,
    latestImageGenerationId: undefined,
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
    mode?: "generate" | "adjust"
    name?: string
    description?: string
    visualNotes?: string
    continuityNotes?: string
    styleGuide?: string
  } = {},
) {
  const character = resolveSubject(workspace, "character", characterId) as Character
  const prompt = composeDetailedPrompt({
    kind: "character",
    name: options.name ?? character.name,
    description: options.description ?? character.description,
    styleGuide:
      options.styleGuide ??
      character.styleGuide ??
      "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
    continuityNotes: options.continuityNotes ?? character.continuityNotes,
    visualNotes: options.visualNotes ?? character.visualNotes,
  })
  const target: AssetImageModelTarget = "asset-character"
  const previousGeneration =
    options.mode === "adjust" && character.latestImageGenerationId
      ? workspace.imageGenerations.find(character.latestImageGenerationId)
      : undefined

  let generatedImageBytes: Uint8Array | undefined
  let mediaType = "image/png"
  let source: ImageGeneration["source"] = "ai-gateway"
  try {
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
    })
    generatedImageBytes = result.image.uint8Array
    mediaType = result.image.mediaType
  } catch {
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

  return workspace.characters.upsert({
    ...character,
    referenceImageUrl: savedImage?.url ?? character.referenceImageUrl,
    latestImageGenerationId: generation.id,
    updatedAt: now(),
  })
}

export async function generateSettingImage(
  workspace: Workspace,
  settingId: string,
  options: {
    adjustments?: string
    mode?: "generate" | "adjust"
    name?: string
    description?: string
    sensoryNotes?: string
    continuityNotes?: string
    styleGuide?: string
  } = {},
) {
  const setting = resolveSubject(workspace, "setting", settingId) as Setting
  const prompt = composeDetailedPrompt({
    kind: "setting",
    name: options.name ?? setting.name,
    description: options.description ?? setting.description,
    styleGuide:
      options.styleGuide ??
      setting.styleGuide ??
      "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
    continuityNotes: options.continuityNotes ?? setting.continuityNotes,
    visualNotes: options.sensoryNotes ?? setting.sensoryNotes,
  })
  const target: AssetImageModelTarget = "asset-setting"
  const previousGeneration =
    options.mode === "adjust" && setting.latestImageGenerationId
      ? workspace.imageGenerations.find(setting.latestImageGenerationId)
      : undefined

  let generatedImageBytes: Uint8Array | undefined
  let mediaType = "image/png"
  let source: ImageGeneration["source"] = "ai-gateway"
  try {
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
    })
    generatedImageBytes = result.image.uint8Array
    mediaType = result.image.mediaType
  } catch {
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

  return workspace.settings.upsert({
    ...setting,
    referenceImageUrl: savedImage?.url ?? setting.referenceImageUrl,
    latestImageGenerationId: generation.id,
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
    latestImageGenerationId: generation.id,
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
    latestImageGenerationId: generation.id,
    updatedAt: now(),
  })
}
