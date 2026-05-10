import { describe, expect, it } from "vitest"

import { createInMemoryAdapter } from "@/data/adapters/memory/adapter"
import { createBook, saveBookSnapshot } from "@/modules/book/service"
import type { Page } from "@/modules/book/types"
import { createCharacter } from "@/modules/canon/service"
import { createWorkspace } from "@/modules/workspace/facade"

import { validateBookDecodability, validatePageDecodability } from "./service"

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

describe("decodability", () => {
  it("passes simple short-a pages, normalized case, and contractions", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, {
      title: "Short A Practice",
      phonicsFocus: ["short a"],
    })
    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: ws.bookSnapshot(book.id)!.world.id,
      order: 1,
      title: "Cat",
      text: "Cat, cat! It's a nap.",
      phonics: ["short a"],
    })

    const report = validatePageDecodability(page, book)

    expect(report.summary.status).toBe("pass")
    expect(report.findings).toEqual([])
  })

  it("flags long-vowel teams, punctuation-only tokens, and repeated questionable forms", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, {
      title: "Short A Practice",
      phonicsFocus: ["short a"],
    })
    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: ws.bookSnapshot(book.id)!.world.id,
      order: 1,
      title: "Train Trouble",
      text: "Train... train.",
      phonics: ["short a"],
    })

    const report = validatePageDecodability(page, book)

    expect(report.summary.status).toBe("needs-review")
    expect(report.findings.some((finding) => finding.reason === "punctuation-only")).toBe(true)
    expect(report.findings.some((finding) => finding.reason === "unfocused-pattern")).toBe(true)
    expect(report.findings.some((finding) => finding.reason === "repeated-questionable-form")).toBe(true)
    expect(report.findings.find((finding) => finding.reason === "unfocused-pattern")?.matchedPattern).toBe("ai")
  })

  it("allows configured sight words and selected character names", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, {
      title: "Named Exceptions",
      phonicsFocus: ["short a"],
      vocabularyFocus: ["train"],
    })
    const snapshot = ws.bookSnapshot(book.id)!
    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: snapshot.world.id,
      order: 1,
      title: "Milo",
      text: "Milo is here.",
      phonics: ["short a"],
    })

    const report = validatePageDecodability(page, book, {
      characters: snapshot.characters,
      settings: snapshot.settings,
    })

    expect(report.findings).toEqual([])
  })

  it("summarizes a full book snapshot from derived validation", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, {
      title: "Book Summary",
      phonicsFocus: ["short a"],
    })
    const snapshot = ws.bookSnapshot(book.id)!

    createCharacter(ws, {
      worldId: snapshot.world.id,
      name: "Lena",
      description: "A helper character.",
    })

    saveBookSnapshot(ws, {
      ...snapshot,
      pages: [
        makePage({
          id: "page-1",
          bookId: book.id,
          worldId: snapshot.world.id,
          order: 1,
          title: "Lena",
          text: "Lena is here.",
          phonics: ["short a"],
        }),
        makePage({
          id: "page-2",
          bookId: book.id,
          worldId: snapshot.world.id,
          order: 2,
          title: "Night",
          text: "The night train arrives.",
          phonics: ["short a"],
        }),
      ],
    })

    const validated = ws.bookSnapshot(book.id)!
    const report = validateBookDecodability(validated)

    expect(report.pages).toHaveLength(2)
    expect(report.findings.length).toBeGreaterThan(0)
    expect(report.summary.status).toBe("needs-review")
    expect(validated.decodability.summary.details).toContain("flagged words")
  })
})
