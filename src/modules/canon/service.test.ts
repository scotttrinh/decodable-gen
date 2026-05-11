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
    expect(initial?.latestImageGenerationId).toBeDefined()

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
    expect(adjusted?.latestImageGenerationId).toBe(initial?.latestImageGenerationId)
    expect(adjustedGeneration?.parentGenerationId).toBe(promotedGenerationId)
    expect(generations).toHaveLength(2)

    expect(adjustedGeneration).toBeDefined()
    const promoted = setCharacterReferenceImage(ws, character.id, adjustedGeneration!.id)
    expect(promoted.referenceImageUrl).toBe(adjustedGeneration!.imageUrl)
    expect(promoted.referenceImageGenerationId).toBe(adjustedGeneration!.id)
    expect(promoted.latestImageGenerationId).toBe(adjustedGeneration!.id)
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
    expect(initial?.latestImageGenerationId).toBeDefined()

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
    expect(adjusted?.latestImageGenerationId).toBe(initial?.latestImageGenerationId)
    expect(adjustedGeneration?.parentGenerationId).toBe(promotedGenerationId)
    expect(generations).toHaveLength(2)

    expect(adjustedGeneration).toBeDefined()
    const promoted = setSettingReferenceImage(ws, setting.id, adjustedGeneration!.id)
    expect(promoted.referenceImageUrl).toBe(adjustedGeneration!.imageUrl)
    expect(promoted.referenceImageGenerationId).toBe(adjustedGeneration!.id)
    expect(promoted.latestImageGenerationId).toBe(adjustedGeneration!.id)
  })

  it("treats the legacy latestImageGenerationId as the reference pointer when no canonical field is present", async () => {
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

    ws.characters.upsert({
      ...character,
      referenceImageUrl: "https://example.test/reference.png",
      latestImageGenerationId: "generation-legacy",
      updatedAt: "2026-05-10T00:00:00.000Z",
    })

    ws.imageGenerations.upsert({
      id: "generation-legacy",
      worldId: world.id,
      subjectKind: "character",
      subjectId: character.id,
      prompt: "Legacy reference",
      imageUrl: "https://example.test/reference.png",
      imagePath: "/virtual/generated-assets/legacy.png",
      mediaType: "image/png",
      model: "test-model",
      source: "ai-gateway",
      createdAt: "2026-05-10T00:00:00.000Z",
    })

    await generateCharacterImage(ws, character.id, {
      mode: "adjust",
      adjustments: "Warm the colors slightly.",
    })

    const generations = ws.imageGenerations.findAll().filter((entry) => entry.subjectId === character.id)
    const candidate = generations.find((entry) => entry.parentGenerationId === "generation-legacy")

    expect(candidate).toBeDefined()
    expect(candidate?.parentGenerationId).toBe("generation-legacy")
  })
})
