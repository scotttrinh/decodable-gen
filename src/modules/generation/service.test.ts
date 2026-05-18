import { beforeEach, describe, expect, it, vi } from "vitest"

const aiMocks = vi.hoisted(() => {
  const createGatewayProvider = {
    languageModel: vi.fn(() => ({ kind: "language-model" })),
    imageModel: vi.fn(() => ({ kind: "image-model" })),
  }

  const gatewayProvider = {
    languageModel: vi.fn(() => ({ kind: "global-language-model" })),
    imageModel: vi.fn(() => ({ kind: "global-image-model" })),
  }

  const createGateway = vi.fn(() => createGatewayProvider)
  const generateObject = vi.fn()
  const generateText = vi.fn()

  return {
    createGateway,
    createGatewayProvider,
    gatewayProvider,
    generateObject,
    generateText,
  }
})

vi.mock("ai", () => ({
  createGateway: aiMocks.createGateway,
  gateway: aiMocks.gatewayProvider,
  generateObject: aiMocks.generateObject,
  generateText: aiMocks.generateText,
}))

import { createInMemoryAdapter } from "@/data/adapters/memory/adapter"
import { createCharacter, createSetting } from "@/modules/canon/service"
import { createWorkspace } from "@/modules/workspace/facade"
import { createWorld } from "@/modules/world/service"
import { createBook, saveBookSnapshot } from "@/modules/book/service"
import { runGenerationStep } from "@/modules/generation/service"
import type { Page } from "@/modules/book/types"

beforeEach(() => {
  vi.clearAllMocks()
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

describe("generation service", () => {
  it("removes stale pages when a pages generation run returns fewer pages", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, { title: "Page Reconciliation" })
    const initialSnapshot = ws.bookSnapshot(book.id)

    expect(initialSnapshot).toBeDefined()

    const seededPages = [
      makePage({
        id: "page-1",
        bookId: book.id,
        worldId: initialSnapshot!.world.id,
        order: 1,
        title: "One",
        text: "One",
      }),
      makePage({
        id: "page-2",
        bookId: book.id,
        worldId: initialSnapshot!.world.id,
        order: 2,
        title: "Two",
        text: "Two",
      }),
      makePage({
        id: "page-3",
        bookId: book.id,
        worldId: initialSnapshot!.world.id,
        order: 3,
        title: "Three",
        text: "Three",
      }),
    ]

    saveBookSnapshot(ws, {
      ...initialSnapshot!,
      pages: seededPages,
    })

    aiMocks.generateObject.mockResolvedValue({
      object: {
        pages: [
          {
            id: "page-a",
            bookId: book.id,
            worldId: initialSnapshot!.world.id,
            order: 1,
            title: "A",
            text: "A",
            phonics: [],
            vocabulary: [],
            illustrationPrompt: "",
            characterIds: [],
            settingIds: [],
          },
        ],
      },
      usage: undefined,
      finishReason: "stop",
    })

    const result = await runGenerationStep(ws, ws.bookSnapshot(book.id)!, "pages")

    expect(result.snapshot.pages).toHaveLength(book.targetPageCount)
    expect(result.snapshot.pages[0]).toEqual(
      expect.objectContaining({
        title: "A",
        text: "A",
        bookId: book.id,
        worldId: initialSnapshot!.world.id,
        order: 1,
      }),
    )
    expect(result.snapshot.pages[0].id).not.toBe("page-a")
    expect(ws.bookSnapshot(book.id)?.pages).toHaveLength(book.targetPageCount)
    expect(ws.pages.findAll().filter((page) => page.bookId === book.id)).toHaveLength(book.targetPageCount)
    expect(ws.pages.find("page-1")).toBeUndefined()
    expect(ws.pages.find("page-2")).toBeUndefined()
    expect(ws.pages.find("page-3")).toBeUndefined()
  })

  it("repairs policy-invalid pages output while recording validation and repair metadata", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, {
      title: "Validation Job Output",
      phonicsFocus: ["short a"],
      targetPageCount: 4,
    })
    const snapshot = ws.bookSnapshot(book.id)!
    const otherWorld = createWorld(ws, { name: "Other World" })
    const otherWorldCharacter = createCharacter(ws, {
      worldId: otherWorld.id,
      name: "Pip",
      description: "A character from another world.",
      visualNotes: "Green cloak.",
      continuityNotes: "Never appears in Validation Job Output.",
    })
    const otherWorldSetting = createSetting(ws, {
      worldId: otherWorld.id,
      name: "Bay",
      description: "A setting from another world.",
      sensoryNotes: "Blue water.",
      continuityNotes: "Never appears in Validation Job Output.",
    })

    aiMocks.generateObject.mockResolvedValueOnce({
      object: {
        pages: [
          {
            id: "page-validation-a",
            bookId: book.id,
            worldId: snapshot.world.id,
            order: 1,
            title: "Train",
            text: "Train train.",
            phonics: ["short a"],
            vocabulary: ["track"],
            illustrationPrompt: "A train on a track.",
            characterIds: [otherWorldCharacter.id],
            settingIds: [otherWorldSetting.id],
          },
          {
            id: "page-validation-b",
            bookId: book.id,
            worldId: snapshot.world.id,
            order: 2,
            title: "Hill",
            text: "A hill.",
            phonics: ["short a"],
            vocabulary: ["hill"],
            illustrationPrompt: "A hill under a sky.",
            characterIds: [],
            settingIds: [],
          },
        ],
      },
      usage: undefined,
      finishReason: "stop",
    })

    const result = await runGenerationStep(ws, snapshot, "pages")
    const output = result.job.output as {
      pages: Array<{
        sourceId: string
        id: string
        bookId: string
        worldId: string
        order: number
        title: string
        text: string
        phonics: string[]
        vocabulary: string[]
        illustrationPrompt: string
        characterIds: string[]
        settingIds: string[]
      }>
      repair: {
        targetPageCount: number
        sourcePageCount: number
        trimmedPageCount: number
        addedPageCount: number
        replacedPageIds: string[]
        discardedPageIds: string[]
        normalizedPageIds: string[]
        removedCharacterIds: string[]
        removedSettingIds: string[]
      }
      decodability: {
        summary: { status: string; flaggedFindings: number }
        findings: Array<{ normalizedWord: string; reason: string }>
      }
    }

    expect(output.pages).toHaveLength(4)
    expect(output.pages[0]).toEqual(
      expect.objectContaining({
        sourceId: "page-validation-a",
        bookId: book.id,
        worldId: snapshot.world.id,
        order: 1,
        title: "Train",
        text: "Train train.",
        illustrationPrompt: "A train on a track.",
      }),
    )
    expect(output.pages[0].id).not.toBe("page-validation-a")
    expect(output.pages[0].characterIds).toEqual([])
    expect(output.pages[0].settingIds).toEqual([])
    expect(output.repair).toEqual(
      expect.objectContaining({
        targetPageCount: 4,
        sourcePageCount: 2,
        trimmedPageCount: 0,
        addedPageCount: 2,
      }),
    )
    expect(output.repair.removedCharacterIds).toEqual([otherWorldCharacter.id])
    expect(output.repair.removedSettingIds).toEqual([otherWorldSetting.id])
    expect(output.decodability.summary.status).toBe("needs-review")
    expect(output.decodability.summary.flaggedFindings).toBeGreaterThan(0)
    expect(output.decodability.findings.some((finding) => finding.normalizedWord === "train")).toBe(true)
    expect(ws.generationJobs.find(result.job.id)?.output).toEqual(result.job.output)
    expect(result.snapshot.pages).toHaveLength(4)
    expect(result.snapshot.draft.pageOrder).toEqual(result.snapshot.pages.map((page) => page.id))
    expect(ws.bookSnapshot(book.id)?.decodability.summary.status).toBe("needs-review")
  })

  it("persists generated characters as canonical world assets", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "Moon Harbor" })
    const otherWorld = createWorld(ws, { name: "Other Harbor" })
    const otherWorldCharacter = createCharacter(ws, {
      worldId: otherWorld.id,
      name: "Pip",
      description: "A character from another world.",
      visualNotes: "Green cloak.",
      continuityNotes: "Never appears in Moon Harbor.",
    })
    const existing = createCharacter(ws, {
      worldId: world.id,
      name: "Milo",
      description: "A lantern keeper.",
      visualNotes: "Yellow boots and a red scarf.",
      continuityNotes: "Always holds the lantern with both hands.",
    })
    const book = createBook(ws, { title: "Canon Characters", worldId: world.id })

    aiMocks.generateObject.mockResolvedValueOnce({
      object: {
        characters: [
          {
            id: "ai-character-milo",
            worldId: "other-world",
            name: "Milo",
            description: "An updated lantern keeper.",
            role: "Guide",
            visualNotes: "Yellow boots, red scarf, and a brighter lantern.",
            continuityNotes: "Always keeps the lantern close.",
          },
          {
            id: otherWorldCharacter.id,
            worldId: "other-world",
            name: "Pip",
            description: "A small helper.",
            role: "Sidekick",
            visualNotes: "Blue coat and round glasses.",
            continuityNotes: "Carries a satchel of seeds.",
          },
        ],
      },
      usage: undefined,
      finishReason: "stop",
    })

    const result = await runGenerationStep(ws, ws.bookSnapshot(book.id)!, "characters")
    const worldCharacters = ws.characters
      .findAll()
      .filter((character) => character.worldId === world.id)
      .sort((a, b) => a.name.localeCompare(b.name))
    const output = result.job.output as {
      characters: Array<{
        suggestedId: string
        persistedId?: string
        action: string
        name: string
      }>
    }

    expect(worldCharacters).toHaveLength(2)
    expect(worldCharacters.map((character) => character.name)).toEqual(["Milo", "Pip"])
    expect(worldCharacters.find((character) => character.name === "Milo")?.id).toBe(existing.id)
    expect(worldCharacters.find((character) => character.name === "Milo")?.description).toBe(
      "An updated lantern keeper.",
    )
    expect(worldCharacters.find((character) => character.name === "Pip")?.worldId).toBe(world.id)
    expect(worldCharacters.find((character) => character.name === "Pip")?.id).not.toBe(otherWorldCharacter.id)
    expect(ws.characters.find(otherWorldCharacter.id)).toEqual(otherWorldCharacter)
    expect(ws.characters.find("ai-character-milo")).toBeUndefined()
    expect(output.characters).toHaveLength(2)
    expect(output.characters[0]).toEqual(
      expect.objectContaining({
        suggestedId: "ai-character-milo",
        persistedId: existing.id,
        action: "updated",
        name: "Milo",
      }),
    )
    expect(output.characters[1]).toEqual(
      expect.objectContaining({
        suggestedId: otherWorldCharacter.id,
        action: "created",
        name: "Pip",
      }),
    )
  })

  it("persists generated settings as canonical world assets", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "Moon Harbor" })
    const otherWorld = createWorld(ws, { name: "Other Harbor" })
    const otherWorldSetting = createSetting(ws, {
      worldId: otherWorld.id,
      name: "Lighthouse Bay",
      description: "A bay from another world.",
      sensoryNotes: "Cold fog.",
      continuityNotes: "Keep separate from Moon Harbor.",
    })
    const existing = createSetting(ws, {
      worldId: world.id,
      name: "Harbor Dock",
      description: "A windy dock at dawn.",
      sensoryNotes: "Salt air and creaking ropes.",
      continuityNotes: "Keep the mooring posts in frame.",
    })
    const book = createBook(ws, { title: "Canon Settings", worldId: world.id })

    aiMocks.generateObject.mockResolvedValueOnce({
      object: {
        settings: [
          {
            id: "ai-setting-harbor-dock",
            worldId: "other-world",
            name: "Harbor Dock",
            description: "A calmer dock with morning light.",
            sensoryNotes: "Warm mist and soft rope creaks.",
            continuityNotes: "Show the mooring posts and waterline.",
          },
          {
            id: otherWorldSetting.id,
            worldId: "other-world",
            name: "Lighthouse Bay",
            description: "A bay with a tall lighthouse.",
            sensoryNotes: "Sea salt and bright gull calls.",
            continuityNotes: "Keep the lighthouse visible in the distance.",
          },
        ],
      },
      usage: undefined,
      finishReason: "stop",
    })

    const result = await runGenerationStep(ws, ws.bookSnapshot(book.id)!, "settings")
    const worldSettings = ws.settings
      .findAll()
      .filter((setting) => setting.worldId === world.id)
      .sort((a, b) => a.name.localeCompare(b.name))
    const output = result.job.output as {
      settings: Array<{
        suggestedId: string
        persistedId?: string
        action: string
        name: string
      }>
    }

    expect(worldSettings).toHaveLength(2)
    expect(worldSettings.map((setting) => setting.name)).toEqual(["Harbor Dock", "Lighthouse Bay"])
    expect(worldSettings.find((setting) => setting.name === "Harbor Dock")?.id).toBe(existing.id)
    expect(worldSettings.find((setting) => setting.name === "Harbor Dock")?.description).toBe(
      "A calmer dock with morning light.",
    )
    expect(worldSettings.find((setting) => setting.name === "Lighthouse Bay")?.worldId).toBe(world.id)
    expect(worldSettings.find((setting) => setting.name === "Lighthouse Bay")?.id).not.toBe(otherWorldSetting.id)
    expect(ws.settings.find(otherWorldSetting.id)).toEqual(otherWorldSetting)
    expect(ws.settings.find("ai-setting-harbor-dock")).toBeUndefined()
    expect(output.settings).toHaveLength(2)
    expect(output.settings[0]).toEqual(
      expect.objectContaining({
        suggestedId: "ai-setting-harbor-dock",
        persistedId: existing.id,
        action: "updated",
        name: "Harbor Dock",
      }),
    )
    expect(output.settings[1]).toEqual(
      expect.objectContaining({
        suggestedId: otherWorldSetting.id,
        action: "created",
        name: "Lighthouse Bay",
      }),
    )
  })

  it("persists generated illustration prompts onto the draft", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, { title: "Illustration Prompts" })
    const snapshot = ws.bookSnapshot(book.id)

    expect(snapshot).toBeDefined()

    aiMocks.generateObject.mockResolvedValueOnce({
      object: {
        illustrationNotes: ["Lantern glow by the window.", "Fox in the rain tunnel."],
      },
      usage: undefined,
      finishReason: "stop",
    })

    const result = await runGenerationStep(ws, snapshot!, "illustrations")

    expect(ws.illustrations.findAll()).toEqual([])
    expect(result.snapshot.draft.illustrationNotes).toEqual([
      "Lantern glow by the window.",
      "Fox in the rain tunnel.",
    ])
    expect(ws.bookSnapshot(book.id)?.draft.illustrationNotes).toEqual([
      "Lantern glow by the window.",
      "Fox in the rain tunnel.",
    ])
    expect(result.job.output).toEqual({
      illustrationNotes: ["Lantern glow by the window.", "Fox in the rain tunnel."],
    })
  })
})
