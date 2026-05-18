import { Children, isValidElement, type ReactElement, type ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"

const navigationMocks = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND")
  }),
}))

const workspaceMocks = vi.hoisted(() => ({
  getWorkspace: vi.fn(),
}))

const componentMocks = vi.hoisted(() => ({
  PageStudio: vi.fn(() => null),
}))

vi.mock("next/navigation", () => ({
  notFound: navigationMocks.notFound,
}))

vi.mock("@/data/workspace-bootstrap", () => ({
  getWorkspace: workspaceMocks.getWorkspace,
}))

vi.mock("@/components/page-studio", () => ({
  PageStudio: componentMocks.PageStudio,
}))

import PageStudioPage from "./page"
import type { Book, Draft, Page } from "@/modules/book/types"
import type { DecodabilityPageReport, ValidatedBookSnapshot } from "@/modules/decodability/types"
import type { BookWorkspaceView } from "@/modules/workspace/types"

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
    title: "Book One",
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
    pageOrder: ["page-a"],
    illustrationNotes: [],
    exportFormats: [],
    notes: "",
    updatedAt: "2026-05-11T00:00:00.000Z",
    ...overrides,
  }
}

function makePage(overrides: Partial<Page> = {}): Page {
  return {
    id: "page-a",
    bookId: "book-1",
    worldId: "world-1",
    order: 1,
    title: "Page A",
    text: "A cat sat.",
    phonics: [],
    vocabulary: [],
    illustrationPrompt: "",
    characterIds: [],
    settingIds: [],
    updatedAt: "2026-05-11T00:00:00.000Z",
    ...overrides,
  }
}

function makeWorkspace(currentPages: Page[], globalPages: Page[]) {
  const book = makeBook()
  const draft = makeDraft({ pageOrder: currentPages.map((page) => page.id) })
  const snapshot = {
    world: {
      id: "world-1",
      name: "World",
      description: "",
      createdAt: "2026-05-11T00:00:00.000Z",
      updatedAt: "2026-05-11T00:00:00.000Z",
    },
    book,
    draft,
    pages: currentPages,
    characters: [],
    settings: [],
    imageGenerations: [],
    decodability: {
      pages: [
        {
          pageId: "page-a",
          pageTitle: "Page A",
          findings: [],
          summary: {
            status: "pass",
            label: "Pass",
            details: "No page issues found.",
            counts: {
              info: 0,
              warning: 0,
              error: 0,
            },
            flaggedPages: 0,
            flaggedFindings: 0,
          },
        },
      ],
      findings: [],
      summary: {
        status: "pass",
        label: "Pass",
        details: "No issues found.",
        counts: {
          info: 0,
          warning: 0,
          error: 0,
        },
        flaggedPages: 0,
        flaggedFindings: 0,
      },
    },
  } satisfies ValidatedBookSnapshot
  const view = {
    worlds: [snapshot.world],
    books: [book],
    drafts: [draft],
    versions: [],
    pages: globalPages,
    characters: [],
    settings: [],
    imageGenerations: [],
    illustrations: [],
    generationJobs: [],
    styles: [],
    selectedBookId: book.id,
    selectedBook: book,
    selectedDraft: draft,
    selectedWorldId: snapshot.world.id,
    selectedWorld: snapshot.world,
  } satisfies BookWorkspaceView

  return {
    ensureSeeded: vi.fn(),
    view: vi.fn(() => view),
    bookSnapshot: vi.fn(() => snapshot),
  }
}

describe("PageStudioPage", () => {
  it("rejects stale page ids that are not in the selected book snapshot", async () => {
    const currentPage = makePage({ id: "page-a" })
    const stalePage = makePage({ id: "page-old", order: 2, title: "Old Page" })
    workspaceMocks.getWorkspace.mockReturnValue(makeWorkspace([currentPage], [currentPage, stalePage]))

    await expect(
      PageStudioPage({
        params: Promise.resolve({ bookId: "book-1", pageId: "page-old" }),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND")
    expect(navigationMocks.notFound).toHaveBeenCalled()
  })

  it("passes the selected page decodability report to PageStudio", async () => {
    const currentPage = makePage({ id: "page-a" })
    workspaceMocks.getWorkspace.mockReturnValue(makeWorkspace([currentPage], [currentPage]))

    const result = await PageStudioPage({
      params: Promise.resolve({ bookId: "book-1", pageId: "page-a" }),
    })

    const pageStudio = findElementByType(result, componentMocks.PageStudio)
    expect(pageStudio?.props.page).toBe(currentPage)

    const decodability = pageStudio?.props.decodability as DecodabilityPageReport | undefined
    expect(decodability?.pageId).toBe("page-a")
    expect(decodability?.summary.status).toBe("pass")
  })
})
