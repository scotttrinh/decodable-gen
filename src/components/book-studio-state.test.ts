import { describe, expect, it } from "vitest"

import { createBookStudioDraftPanelKey, createBookStudioFormState } from "@/components/book-studio-state"

const timestamp = "2026-05-10T00:00:00.000Z"

function makeBook(overrides: Partial<Parameters<typeof createBookStudioFormState>[0]> = {}) {
  return {
    id: "book-1",
    worldId: "world-1",
    slug: "book-one",
    title: "Book One",
    subtitle: "A subtitle",
    summary: "A summary",
    readingLevel: "level-2" as const,
    phonicsFocus: ["sh", "th"],
    vocabularyFocus: ["glow", "kind"],
    targetPageCount: 8,
    activeDraftId: "draft-1",
    status: "draft" as const,
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  }
}

function makeDraft(overrides: Partial<NonNullable<Parameters<typeof createBookStudioFormState>[1]>> = {}) {
  return {
    id: "draft-1",
    bookId: "book-1",
    outline: ["Intro", "Middle", "End"],
    pageOrder: ["page-1", "page-2"],
    illustrationNotes: ["note one", "note two"],
    exportFormats: ["web" as const, "pdf" as const],
    notes: "Draft notes",
    updatedAt: timestamp,
    ...overrides,
  }
}

describe("createBookStudioFormState", () => {
  it("derives the editor state from the selected book and draft", () => {
    const state = createBookStudioFormState(
      makeBook(),
      makeDraft(),
    )

    expect(state).toEqual({
      title: "Book One",
      subtitle: "A subtitle",
      summary: "A summary",
      readingLevel: "level-2",
      phonicsFocus: "sh, th",
      vocabularyFocus: "glow, kind",
      targetPageCount: 8,
      notes: "Draft notes",
      outline: "Intro\nMiddle\nEnd",
      illustrationNotes: "note one\nnote two",
    })
  })

  it("falls back to empty draft fields for a fresh selection", () => {
    expect(createBookStudioFormState()).toEqual({
      title: "",
      subtitle: "",
      summary: "",
      readingLevel: "level-1",
      phonicsFocus: "",
      vocabularyFocus: "",
      targetPageCount: 6,
      notes: "",
      outline: "",
      illustrationNotes: "",
    })
  })

  it("creates a different draft panel key when the selected book changes", () => {
    const bookOne = makeBook({ id: "book-1", activeDraftId: "draft-1" })
    const bookTwo = makeBook({ id: "book-2", activeDraftId: "draft-2" })

    expect(createBookStudioDraftPanelKey(bookOne, makeDraft({ id: "draft-1", bookId: "book-1" }))).toBe("book-1:draft-1")
    expect(createBookStudioDraftPanelKey(bookTwo, makeDraft({ id: "draft-2", bookId: "book-2" }))).toBe("book-2:draft-2")
    expect(createBookStudioDraftPanelKey(bookOne, makeDraft({ id: "draft-1", bookId: "book-1" }))).not.toBe(
      createBookStudioDraftPanelKey(bookTwo, makeDraft({ id: "draft-2", bookId: "book-2" })),
    )
  })

  it("creates a different draft panel key when the selected draft changes for the same book", () => {
    const book = makeBook({ id: "book-1" })

    expect(createBookStudioDraftPanelKey(book, makeDraft({ id: "draft-1" }))).toBe("book-1:draft-1")
    expect(createBookStudioDraftPanelKey(book, makeDraft({ id: "draft-2" }))).toBe("book-1:draft-2")
  })
})
