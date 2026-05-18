import { beforeEach, describe, expect, it, vi } from "vitest"

const testState = vi.hoisted(() => {
  const assetStore = new Map<string, { bytes: Uint8Array; filePath: string; mediaType: string }>()
  let assetCounter = 0

  const createGatewayProvider = {
    languageModel: vi.fn(() => ({ kind: "language-model" })),
    imageModel: vi.fn(() => ({ kind: "image-model" })),
  }

  const gatewayProvider = {
    languageModel: vi.fn(() => ({ kind: "global-language-model" })),
    imageModel: vi.fn(() => ({ kind: "global-image-model" })),
  }

  const createGateway = vi.fn(() => createGatewayProvider)
  const generateImage = vi.fn()
  const generateText = vi.fn()
  const saveGeneratedAssetFile = vi.fn((input: {
    worldId: string
    kind: string
    projectId: string
    mediaType: string
    bytes: Uint8Array
  }) => {
    const extension = input.mediaType === "image/svg+xml" ? "svg" : "png"
    const relativePath = `${input.worldId}/${input.kind}/${input.projectId}/asset-${++assetCounter}.${extension}`
    const filePath = `/virtual/generated-assets/${relativePath}`
    assetStore.set(relativePath, {
      bytes: input.bytes,
      filePath,
      mediaType: input.mediaType,
    })
    return {
      relativePath,
      filePath,
      url: `/api/generated-assets/${relativePath}`,
      mediaType: input.mediaType,
    }
  })
  const readGeneratedAssetFile = vi.fn((relativePath: string) => assetStore.get(relativePath))

  return {
    assetStore,
    reset() {
      assetStore.clear()
      assetCounter = 0
      createGatewayProvider.languageModel.mockClear()
      createGatewayProvider.imageModel.mockClear()
      gatewayProvider.languageModel.mockClear()
      gatewayProvider.imageModel.mockClear()
      createGateway.mockClear()
      generateImage.mockReset()
      generateText.mockReset()
      saveGeneratedAssetFile.mockClear()
      readGeneratedAssetFile.mockClear()
    },
    createGateway,
    createGatewayProvider,
    gatewayProvider,
    generateImage,
    generateText,
    saveGeneratedAssetFile,
    readGeneratedAssetFile,
  }
})

vi.mock("ai", () => ({
  createGateway: testState.createGateway,
  gateway: testState.gatewayProvider,
  generateImage: testState.generateImage,
  generateText: testState.generateText,
}))

vi.mock("@/modules/generation/assets-fs", () => ({
  saveGeneratedAssetFile: testState.saveGeneratedAssetFile,
  readGeneratedAssetFile: testState.readGeneratedAssetFile,
  guessMediaTypeFromPath: (filePath: string) =>
    filePath.endsWith(".svg") ? "image/svg+xml" : "image/png",
}))

import { createInMemoryAdapter } from "@/data/adapters/memory/adapter"
import { createCharacter, createSetting, generateCharacterImage, generateSettingImage, setCharacterReferenceImage, setSettingReferenceImage } from "@/modules/canon/service"
import { createWorld } from "@/modules/world/service"
import { createWorkspace } from "@/modules/workspace/facade"

beforeEach(() => {
  vi.clearAllMocks()
  testState.reset()
  testState.generateImage.mockImplementation(async () => ({
    image: {
      uint8Array: new Uint8Array([1, 2, 3]),
      mediaType: "image/png",
    },
  }))
})

function freshWorkspace() {
  return createWorkspace(createInMemoryAdapter())
}

describe("canon image generation", () => {
  it("keeps adjusted character images as candidates until they are promoted", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "Moon Harbor" })
    const character = createCharacter(ws, {
      worldId: world.id,
      name: "Iris",
      description: "A lighthouse keeper.",
      visualNotes: "Wears a brass lantern.",
      continuityNotes: "Always stands by the sea wall.",
    })

    await generateCharacterImage(ws, character.id, { mode: "generate" })
    const initial = ws.characters.find(character.id)
    expect(initial?.referenceImageUrl).toBeDefined()
    expect(initial?.referenceImageGenerationId).toBeDefined()
    expect(initial).not.toHaveProperty("latestImageGenerationId")

    await generateCharacterImage(ws, character.id, {
      mode: "adjust",
      adjustments: "Soften the smile and warm the palette.",
    })

    const adjusted = ws.characters.find(character.id)
    const generations = ws.imageGenerations.findAll().filter((entry) => entry.subjectId === character.id)
    const promotedGenerationId = initial?.referenceImageGenerationId
    const adjustedGeneration = generations.find((entry) => entry.parentGenerationId === promotedGenerationId)

    expect(adjusted?.referenceImageUrl).toBe(initial?.referenceImageUrl)
    expect(adjusted?.referenceImageGenerationId).toBe(initial?.referenceImageGenerationId)
    expect(adjusted).not.toHaveProperty("latestImageGenerationId")
    expect(adjustedGeneration?.parentGenerationId).toBe(promotedGenerationId)
    expect(generations).toHaveLength(2)

    expect(adjustedGeneration).toBeDefined()
    const promoted = setCharacterReferenceImage(ws, character.id, adjustedGeneration!.id)
    expect(promoted.referenceImageUrl).toBe(adjustedGeneration!.imageUrl)
    expect(promoted.referenceImageGenerationId).toBe(adjustedGeneration!.id)
    expect(promoted).not.toHaveProperty("latestImageGenerationId")
  })

  it("can generate a character candidate without promoting it when promote is false", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "Moon Harbor" })
    const character = createCharacter(ws, {
      worldId: world.id,
      name: "Iris",
      description: "A lighthouse keeper.",
      visualNotes: "Wears a brass lantern.",
      continuityNotes: "Always stands by the sea wall.",
    })

    await generateCharacterImage(ws, character.id, { mode: "generate" })
    const initial = ws.characters.find(character.id)

    await generateCharacterImage(ws, character.id, { mode: "generate", promote: false })

    const updated = ws.characters.find(character.id)
    const generations = ws.imageGenerations.findAll().filter((entry) => entry.subjectId === character.id)

    expect(initial?.referenceImageUrl).toBeDefined()
    expect(updated?.referenceImageUrl).toBe(initial?.referenceImageUrl)
    expect(updated?.referenceImageGenerationId).toBe(initial?.referenceImageGenerationId)
    expect(generations).toHaveLength(2)
    expect(generations[1]?.parentGenerationId).toBeUndefined()
  })

  it("keeps adjusted setting images as candidates until they are promoted", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "Moon Harbor" })
    const setting = createSetting(ws, {
      worldId: world.id,
      name: "Harbor Dock",
      description: "A windy dock at dawn.",
      sensoryNotes: "Salt air and creaking ropes.",
      continuityNotes: "Keep the ropes and mooring posts visible.",
    })

    await generateSettingImage(ws, setting.id, { mode: "generate" })
    const initial = ws.settings.find(setting.id)
    expect(initial?.referenceImageUrl).toBeDefined()
    expect(initial?.referenceImageGenerationId).toBeDefined()
    expect(initial).not.toHaveProperty("latestImageGenerationId")

    await generateSettingImage(ws, setting.id, {
      mode: "adjust",
      adjustments: "Make the dawn light softer and add a little mist.",
    })

    const adjusted = ws.settings.find(setting.id)
    const generations = ws.imageGenerations.findAll().filter((entry) => entry.subjectId === setting.id)
    const promotedGenerationId = initial?.referenceImageGenerationId
    const adjustedGeneration = generations.find((entry) => entry.parentGenerationId === promotedGenerationId)

    expect(adjusted?.referenceImageUrl).toBe(initial?.referenceImageUrl)
    expect(adjusted?.referenceImageGenerationId).toBe(initial?.referenceImageGenerationId)
    expect(adjusted).not.toHaveProperty("latestImageGenerationId")
    expect(adjustedGeneration?.parentGenerationId).toBe(promotedGenerationId)
    expect(generations).toHaveLength(2)

    expect(adjustedGeneration).toBeDefined()
    const promoted = setSettingReferenceImage(ws, setting.id, adjustedGeneration!.id)
    expect(promoted.referenceImageUrl).toBe(adjustedGeneration!.imageUrl)
    expect(promoted.referenceImageGenerationId).toBe(adjustedGeneration!.id)
    expect(promoted).not.toHaveProperty("latestImageGenerationId")
  })

  it("can generate a setting candidate without promoting it when promote is false", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "Moon Harbor" })
    const setting = createSetting(ws, {
      worldId: world.id,
      name: "Harbor Dock",
      description: "A windy dock at dawn.",
      sensoryNotes: "Salt air and creaking ropes.",
      continuityNotes: "Keep the ropes and mooring posts visible.",
    })

    await generateSettingImage(ws, setting.id, { mode: "generate" })
    const initial = ws.settings.find(setting.id)

    await generateSettingImage(ws, setting.id, { mode: "generate", promote: false })

    const updated = ws.settings.find(setting.id)
    const generations = ws.imageGenerations.findAll().filter((entry) => entry.subjectId === setting.id)

    expect(initial?.referenceImageUrl).toBeDefined()
    expect(updated?.referenceImageUrl).toBe(initial?.referenceImageUrl)
    expect(updated?.referenceImageGenerationId).toBe(initial?.referenceImageGenerationId)
    expect(generations).toHaveLength(2)
    expect(generations[1]?.parentGenerationId).toBeUndefined()
  })
})
