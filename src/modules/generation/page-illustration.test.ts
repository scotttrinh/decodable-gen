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
import { createBook, saveBookSnapshot } from "@/modules/book/service"
import { generatePageIllustration } from "@/modules/generation/page-illustration"
import { createCharacter } from "@/modules/canon/service"
import { createWorld } from "@/modules/world/service"
import { createWorkspace } from "@/modules/workspace/facade"
import type { Page } from "@/modules/book/types"
import { saveGeneratedAssetFile } from "@/modules/generation/assets-fs"

beforeEach(() => {
  vi.clearAllMocks()
  testState.reset()
  testState.generateText.mockResolvedValue({
    files: [
      {
        uint8Array: new Uint8Array([9, 9, 9]),
        mediaType: "image/png",
      },
    ],
  })
})

function freshWorkspace() {
  return createWorkspace(createInMemoryAdapter())
}

function makePage(
  overrides: Partial<Page> & Pick<Page, "id" | "bookId" | "worldId" | "order" | "title" | "text">,
): Page {
  return {
    phonics: [],
    vocabulary: [],
    illustrationPrompt: "",
    characterIds: [],
    settingIds: [],
    updatedAt: "2026-05-10T00:00:00.000Z",
    ...overrides,
  }
}

describe("page illustration generation", () => {
  it("uses the promoted reference image instead of a newer unpromoted candidate", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, {
      name: "Harbor World",
      styleGuide: "Soft gouache with clear silhouettes.",
    })
    const book = createBook(ws, {
      title: "Harbor Book",
      worldId: world.id,
    })
    const snapshot = ws.bookSnapshot(book.id)

    expect(snapshot).toBeDefined()

    const character = createCharacter(ws, {
      worldId: world.id,
      name: "Iris",
      description: "A lighthouse keeper.",
      visualNotes: "Wears a brass lantern.",
      continuityNotes: "Always stands by the sea wall.",
    })

    const referenceAsset = saveGeneratedAssetFile({
      worldId: world.id,
      kind: "character",
      projectId: character.id,
      mediaType: "image/png",
      bytes: new Uint8Array([1, 1, 1]),
    })
    const candidateAsset = saveGeneratedAssetFile({
      worldId: world.id,
      kind: "character",
      projectId: character.id,
      mediaType: "image/png",
      bytes: new Uint8Array([2, 2, 2]),
    })

    ws.imageGenerations.upsert({
      id: "generation-reference",
      worldId: world.id,
      subjectKind: "character",
      subjectId: character.id,
      prompt: "Reference image",
      imageUrl: referenceAsset.url,
      imagePath: referenceAsset.relativePath,
      mediaType: referenceAsset.mediaType,
      model: "test-model",
      source: "ai-gateway",
      createdAt: "2026-05-10T00:00:00.000Z",
    })
    ws.imageGenerations.upsert({
      id: "generation-candidate",
      worldId: world.id,
      subjectKind: "character",
      subjectId: character.id,
      prompt: "Adjusted candidate",
      adjustments: "Make the pose softer.",
      parentGenerationId: "generation-reference",
      imageUrl: candidateAsset.url,
      imagePath: candidateAsset.relativePath,
      mediaType: candidateAsset.mediaType,
      model: "test-model",
      source: "ai-gateway",
      createdAt: "2026-05-10T00:01:00.000Z",
    })
    ws.characters.upsert({
      ...character,
      referenceImageUrl: referenceAsset.url,
      referenceImageGenerationId: "generation-reference",
      updatedAt: "2026-05-10T00:02:00.000Z",
    })

    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: world.id,
      order: 1,
      title: "Dock Light",
      text: "Iris lifts the lantern at the dock.",
      characterIds: [character.id],
    })

    saveBookSnapshot(ws, {
      ...snapshot!,
      pages: [page],
    })

    await generatePageIllustration(ws, page.id, book.id)

    expect(testState.readGeneratedAssetFile).toHaveBeenCalledWith(referenceAsset.relativePath)
    expect(testState.readGeneratedAssetFile).not.toHaveBeenCalledWith(candidateAsset.relativePath)

    const call = testState.generateText.mock.calls[0]
    expect(call).toBeDefined()
    const message = call[0].messages[0]
    expect(Array.isArray(message.content)).toBe(true)
    const imageParts = (message.content as Array<{ type: string; image?: Uint8Array }>).filter(
      (part) => part.type === "image",
    ) as Array<{ type: "image"; image: Uint8Array }>

    expect(imageParts).toHaveLength(1)
    expect(Array.from(imageParts[0].image)).toEqual([1, 1, 1])
  })
})
