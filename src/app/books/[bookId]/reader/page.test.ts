import * as React from "react"
import { Children, isValidElement, type ReactElement, type ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"

const workspaceMocks = vi.hoisted(() => ({
  getWorkspace: vi.fn(),
}))

const imageMocks = vi.hoisted(() => ({
  NextImage: vi.fn((props: React.ComponentProps<"img">) => React.createElement("img", props)),
}))

vi.mock("@/data/workspace-bootstrap", () => ({
  getWorkspace: workspaceMocks.getWorkspace,
}))

vi.mock("next/image", () => ({
  default: imageMocks.NextImage,
}))

import ReaderPage from "./page"
import type { Book, Draft, Page } from "@/modules/book/types"
import type { Illustration } from "@/modules/generation/types"

function findElementByType(
  node: ReactNode,
  type: unknown,
): ReactElement<Record<string, unknown>> | undefined {
  if (isValidElement(node)) {
    if (node.type === type) {
      return node as ReactElement<Record<string, unknown>>
    }
    return findElementByType((node.props as { children?: ReactNode }).children, type)
  }

  if (!Array.isArray(node)) return undefined

  for (const child of Children.toArray(node)) {
    const match = findElementByType(child, type)
    if (match) return match
  }

  return undefined
}

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: "book-1",
    worldId: "world-1",
    slug: "book-1",
    title: "Reader Book",
    subtitle: "Subtitle",
    summary: "Summary",
    readingLevel: "level-1",
    phonicsFocus: [],
    vocabularyFocus: [],
    targetPageCount: 2,
    activeDraftId: "draft-1",
    latestVersionId: undefined,
    status: "draft",
    createdAt: "2026-05-11T00:00:00.000Z",
    updatedAt: "2026-05-11T00:00:00.000Z",
    ...overrides,
  }
}

function makeDraft(overrides: Partial<Draft> = {}): Draft {
  return {
    id: "draft-1",
    bookId: "book-1",
    outline: [],
    pageOrder: ["page-1"],
    illustrationNotes: [],
    exportFormats: ["web", "pdf"],
    notes: "",
    updatedAt: "2026-05-11T00:00:00.000Z",
    ...overrides,
  }
}

function makePage(overrides: Partial<Page> = {}): Page {
  return {
    id: "page-1",
    bookId: "book-1",
    worldId: "world-1",
    order: 1,
    title: "Page One",
    text: "The fox reads.",
    phonics: [],
    vocabulary: [],
    illustrationPrompt: "",
    characterIds: [],
    settingIds: [],
    updatedAt: "2026-05-11T00:00:00.000Z",
    ...overrides,
  }
}

describe("BookReaderPage", () => {
  it("renders the selected illustration as an image in the reader", async () => {
    const page = makePage({ selectedIllustrationId: "illustration-1" })
    const book = makeBook()
    const draft = makeDraft()
    const illustration: Illustration = {
      id: "illustration-1",
      bookId: book.id,
      pageId: page.id,
      prompt: "A fox with a book",
      imagePath: undefined,
      mediaType: "image/png",
      model: "test-model",
      status: "generated",
      updatedAt: "2026-05-11T00:00:00.000Z",
      assetUrl: "data:image/png;base64,AAAA",
    }

    workspaceMocks.getWorkspace.mockReturnValue({
      bookSnapshot: vi.fn(() => ({
        world: {
          id: "world-1",
          name: "World",
          description: "",
          createdAt: "2026-05-11T00:00:00.000Z",
          updatedAt: "2026-05-11T00:00:00.000Z",
        },
        book,
        draft,
        pages: [page],
        characters: [],
        settings: [],
        imageGenerations: [],
        decodability: {
          pages: [],
          findings: [],
          summary: {
            status: "pass",
            label: "Pass",
            details: "",
            counts: {
              info: 0,
              warning: 0,
              error: 0,
            },
            flaggedPages: 0,
            flaggedFindings: 0,
          },
        },
      })),
      snapshot: vi.fn(() => ({
        illustrations: [illustration],
      })),
    })

    const result = await ReaderPage({
      params: Promise.resolve({ bookId: book.id }),
    })

    const image = findElementByType(result, imageMocks.NextImage)
    expect(image?.props.src).toContain("data:image/png;base64,")
    expect(image?.props.alt).toContain("Page 1: Page One")
  })
})
