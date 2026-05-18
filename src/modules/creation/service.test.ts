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
  return {
    createGateway: vi.fn(() => createGatewayProvider),
    gatewayProvider,
    generateObject: vi.fn(),
    generateText: vi.fn(),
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
import {
  acceptBookPlan,
  acceptWorldPlan,
  generateBookPlan,
  generateWorldPlan,
} from "@/modules/creation/service"
import { generationJobSchema } from "@/modules/generation/types"
import { createWorkspace } from "@/modules/workspace/facade"
import { createWorld } from "@/modules/world/service"

function freshWorkspace() {
  return createWorkspace(createInMemoryAdapter())
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("creation service", () => {
  it("loads legacy book-scoped generation jobs through the generalized schema", () => {
    const parsed = generationJobSchema.parse({
      id: "job-legacy",
      bookId: "book-1",
      step: "asset-sheet",
      model: "legacy",
      prompt: "legacy prompt",
      parameters: {},
      output: {},
      status: "complete",
      createdAt: "2026-05-10T00:00:00.000Z",
      updatedAt: "2026-05-10T00:00:00.000Z",
    })

    expect(parsed.kind).toBe("illustrations")
    expect(parsed.step).toBe("illustrations")
    expect(parsed.subject).toEqual({ type: "book", id: "book-1" })
  })

  it("generates a world plan without persisting domain records, then accepts only selected assets", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const before = ws.snapshot()

    aiMocks.generateObject.mockRejectedValueOnce(new Error("use fallback"))

    const plan = await generateWorldPlan(ws, {
      prompt: "A sunny bug village",
      workingName: "Bug Vale",
      density: "balanced",
    })

    expect(ws.snapshot().worlds).toHaveLength(before.worlds.length)
    expect(ws.snapshot().characters).toHaveLength(before.characters.length)
    expect(ws.snapshot().settings).toHaveLength(before.settings.length)
    expect(ws.snapshot().generationJobs.find((job) => job.id === plan.jobId)?.kind).toBe("world.plan")

    const acceptedCharacter = plan.characters[0]
    const rejectedCharacter = plan.characters[1]
    const acceptedSetting = plan.settings[0]
    const result = acceptWorldPlan(ws, {
      plan,
      acceptedCharacterIds: [acceptedCharacter.id],
      acceptedSettingIds: [acceptedSetting.id],
    })

    expect(result.worldId).toBe(plan.world.id)
    expect(ws.worlds.find(plan.world.id)?.name).toBe("Bug Vale")
    expect(ws.characters.find(acceptedCharacter.id)?.id).toBe(acceptedCharacter.id)
    expect(ws.characters.find(rejectedCharacter.id)).toBeUndefined()
    expect(ws.settings.find(acceptedSetting.id)?.id).toBe(acceptedSetting.id)
    expect(ws.creationCommands.findAll()).toEqual([
      expect.objectContaining({ kind: "world-forge", status: "completed" }),
    ])
    expect(ws.creationEvents.findAll().map((event) => event.type)).toEqual(
      expect.arrayContaining(["world.created", "character.created", "setting.created", "command.completed"]),
    )
  })

  it("accepts a book plan without modifying existing assets and generates pages after acceptance", async () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "Harbor" })
    const character = createCharacter(ws, {
      worldId: world.id,
      name: "Mina",
      description: "A careful reader.",
      visualNotes: "Yellow boots.",
      continuityNotes: "Keeps the same boots.",
    })
    const setting = createSetting(ws, {
      worldId: world.id,
      name: "Dock",
      description: "A quiet dock.",
      sensoryNotes: "Salt air.",
      continuityNotes: "Keep the dock rails.",
    })
    const originalCharacter = ws.characters.find(character.id)
    const originalSetting = ws.settings.find(setting.id)

    aiMocks.generateObject.mockRejectedValueOnce(new Error("use fallback plan"))
    const plan = await generateBookPlan(ws, {
      prompt: "Mina spots a map",
      worldId: world.id,
      readingLevel: "level-1",
      targetPageCount: 4,
      ogFocusIds: [],
      manualPhonics: ["short a"],
      manualVocabulary: ["map"],
      mustIncludeCharacterIds: [character.id],
      mustIncludeSettingIds: [setting.id],
    })

    expect(ws.books.findAll().filter((book) => book.worldId === world.id)).toHaveLength(0)
    expect(plan.selectedCharacterIds).toContain(character.id)
    expect(plan.selectedSettingIds).toContain(setting.id)

    aiMocks.generateObject.mockResolvedValueOnce({
      object: {
        pages: Array.from({ length: 4 }, (_, index) => ({
          id: `generated-page-${index + 1}`,
          bookId: "placeholder",
          worldId: world.id,
          order: index + 1,
          title: `Page ${index + 1}`,
          text: `A map ${index + 1}.`,
          phonics: ["short a"],
          vocabulary: ["map"],
          illustrationPrompt: `Mina at the dock ${index + 1}.`,
          characterIds: [character.id],
          settingIds: [setting.id],
        })),
      },
      usage: undefined,
      finishReason: "stop",
    })

    const result = await acceptBookPlan(ws, {
      plan: {
        ...plan,
        proposedCharacters: [
          {
            id: "character-new",
            worldId: world.id,
            name: "Ned",
            description: "A helpful friend.",
            role: "supporting",
            visualNotes: "Blue cap.",
            continuityNotes: "Keeps the cap.",
          },
        ],
        proposedSettings: [
          {
            id: "setting-new",
            worldId: world.id,
            name: "Boat Shed",
            description: "A small shed.",
            sensoryNotes: "Wood and rope.",
            continuityNotes: "Keep the red door.",
          },
        ],
      },
      acceptedProposedCharacterIds: ["character-new"],
      acceptedProposedSettingIds: [],
    })

    expect(result.status).toBe("completed")
    expect(ws.characters.find(character.id)).toEqual(originalCharacter)
    expect(ws.settings.find(setting.id)).toEqual(originalSetting)
    expect(ws.characters.find("character-new")?.worldId).toBe(world.id)
    expect(ws.settings.find("setting-new")).toBeUndefined()

    const snapshot = ws.bookSnapshot(result.bookId)
    expect(snapshot?.pages).toHaveLength(4)
    expect(snapshot?.pages[0].characterIds).toContain(character.id)
    expect(snapshot?.pages[0].illustrationPrompt).toContain("Mina at the dock")
    expect(ws.illustrations.findAll().filter((illustration) => illustration.bookId === result.bookId)).toHaveLength(0)
    expect(ws.creationEvents.findAll().map((event) => event.type)).toEqual(
      expect.arrayContaining([
        "book.created",
        "character.selected",
        "setting.selected",
        "character.created",
        "page.created",
        "command.completed",
      ]),
    )
  })

})
