import { describe, expect, it } from "vitest"

import { createBookStudioFormState } from "@/components/book-studio-state"

describe("createBookStudioFormState", () => {
  it("derives the editor state from the selected book and draft", () => {
    const state = createBookStudioFormState(
      {
        id: "book-1",
        worldId: "world-1",
        slug: "book-one",
        title: "Book One",
        subtitle: "A subtitle",
        summary: "A summary",
        readingLevel: "level-2",
        phonicsFocus: ["sh", "th"],
        vocabularyFocus: ["glow", "kind"],
        targetPageCount: 8,
        activeDraftId: "draft-1",
        status: "draft",
        createdAt: "2026-05-10T00:00:00.000Z",
        updatedAt: "2026-05-10T00:00:00.000Z",
      },
      {
        id: "draft-1",
        bookId: "book-1",
        outline: ["Intro", "Middle", "End"],
        pageOrder: ["page-1", "page-2"],
        illustrationNotes: ["note one", "note two"],
        exportFormats: ["web", "pdf"],
        notes: "Draft notes",
        updatedAt: "2026-05-10T00:00:00.000Z",
      },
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
})
