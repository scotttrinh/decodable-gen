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
import { createWorkspace } from "@/modules/workspace/facade"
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

    expect(result.snapshot.pages.map((page) => page.id)).toEqual(["page-a"])
    expect(ws.bookSnapshot(book.id)?.pages.map((page) => page.id)).toEqual(["page-a"])
    expect(ws.pages.findAll().filter((page) => page.bookId === book.id).map((page) => page.id)).toEqual([
      "page-a",
    ])
    expect(ws.pages.find("page-1")).toBeUndefined()
    expect(ws.pages.find("page-2")).toBeUndefined()
    expect(ws.pages.find("page-3")).toBeUndefined()
  })
})
