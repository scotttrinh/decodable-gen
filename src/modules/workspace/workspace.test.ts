import { describe, expect, it } from "vitest"

import { createInMemoryAdapter } from "@/data/adapters/memory/adapter"
import { createWorkspace } from "@/modules/workspace/facade"
import {
  createBook,
  createVersionFromDraft,
  restoreVersion,
  saveBookSnapshot,
  selectPageIllustration,
  updatePage,
} from "@/modules/book/service"
import { createWorld } from "@/modules/world/service"
import { createCharacter, createSetting } from "@/modules/canon/service"
import type { Page } from "@/modules/book/types"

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

describe("workspace", () => {
  it("seeds the workspace and preserves draft/version flow", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const data = ws.snapshot()

    expect(data.worlds).toHaveLength(1)
    expect(data.books).toHaveLength(1)
    expect(data.drafts).toHaveLength(1)
    expect(data.versions).toHaveLength(1)
    expect(data.characters).toHaveLength(3)
    expect(data.settings).toHaveLength(3)
    expect(data.imageGenerations).toHaveLength(0)
    expect(data.books[0].worldId).toBe(data.worlds[0].id)

    const book = data.books[0]
    const version = createVersionFromDraft(ws, book.id, "QA freeze")
    const afterVersion = ws.snapshot()
    expect(afterVersion.versions.some((entry) => entry.id === version.id)).toBe(true)
    expect(afterVersion.books[0].latestVersionId).toBe(version.id)
    expect(afterVersion.books[0].status).toBe("published")

    const restoredDraft = restoreVersion(ws, version.id)
    const afterRestore = ws.snapshot()

    expect(restoredDraft.id).not.toBe(book.activeDraftId)
    expect(afterRestore.books[0].activeDraftId).toBe(restoredDraft.id)
    expect(afterRestore.books[0].status).toBe("draft")
    expect(afterRestore.versions.some((entry) => entry.id === version.id)).toBe(true)
  })

  it("creates and scopes canon assets by world", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, {
      name: "Moon Harbor",
      description: "A fresh world for a new story.",
      tagline: "Quiet harbor tales.",
    })

    const character = createCharacter(ws, {
      worldId: world.id,
      name: "Iris",
      description: "A lighthouse keeper.",
      visualNotes: "Wears a brass lantern.",
      continuityNotes: "Always stands by the sea wall.",
    })
    const setting = createSetting(ws, {
      worldId: world.id,
      name: "Harbor Dock",
      description: "A windy dock at dawn.",
      sensoryNotes: "Salt air and creaking ropes.",
      continuityNotes: "Keep the ropes and mooring posts visible.",
    })

    const data = ws.snapshot()
    expect(data.characters.some((entry) => entry.id === character.id)).toBe(true)
    expect(data.settings.some((entry) => entry.id === setting.id)).toBe(true)
    expect(data.characters.find((entry) => entry.id === character.id)?.worldId).toBe(world.id)
    expect(data.settings.find((entry) => entry.id === setting.id)?.worldId).toBe(world.id)
  })

  it("creates blank draft books ready for editing", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, { title: "Fresh Draft" })
    const data = ws.snapshot()
    const created = data.books.find((entry) => entry.id === book.id)
    const draft = data.drafts.find((entry) => entry.id === book.activeDraftId)

    expect(created?.status).toBe("draft")
    expect(created?.title).toBe("Fresh Draft")
    expect(draft?.bookId).toBe(book.id)
    expect(draft?.pageOrder).toHaveLength(0)
  })

  it("reconciles book pages exactly when a later snapshot is shorter", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, { title: "Reconcile Pages" })
    const initialSnapshot = ws.bookSnapshot(book.id)
    expect(initialSnapshot).toBeDefined()

    const firstPages = [
      makePage({ id: "page-1", bookId: book.id, worldId: initialSnapshot!.world.id, order: 1, title: "One", text: "One" }),
      makePage({ id: "page-2", bookId: book.id, worldId: initialSnapshot!.world.id, order: 2, title: "Two", text: "Two" }),
      makePage({ id: "page-3", bookId: book.id, worldId: initialSnapshot!.world.id, order: 3, title: "Three", text: "Three" }),
    ]

    saveBookSnapshot(ws, {
      ...initialSnapshot!,
      pages: firstPages,
    })

    const shorterSnapshot = ws.bookSnapshot(book.id)
    expect(shorterSnapshot?.pages.map((page) => page.id)).toEqual(["page-1", "page-2", "page-3"])
    expect(shorterSnapshot?.draft.pageOrder).toEqual(["page-1", "page-2", "page-3"])

    const nextPages = [
      makePage({ id: "page-a", bookId: book.id, worldId: initialSnapshot!.world.id, order: 1, title: "A", text: "A" }),
      makePage({ id: "page-b", bookId: book.id, worldId: initialSnapshot!.world.id, order: 2, title: "B", text: "B" }),
    ]

    saveBookSnapshot(ws, {
      ...shorterSnapshot!,
      pages: nextPages,
    })

    const reconciled = ws.bookSnapshot(book.id)
    expect(reconciled?.pages.map((page) => page.id)).toEqual(["page-a", "page-b"])
    expect(reconciled?.draft.pageOrder).toEqual(["page-a", "page-b"])
    expect(ws.pages.findAll().filter((page) => page.bookId === book.id).map((page) => page.id)).toEqual([
      "page-a",
      "page-b",
    ])
  })

  it("selects a page illustration without mutating other page fields", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, { title: "Illustration Selection" })
    const snapshot = ws.bookSnapshot(book.id)
    expect(snapshot).toBeDefined()

    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: snapshot!.world.id,
      order: 1,
      title: "Keep Me",
      text: "Keep me too.",
      phonics: ["sh"],
      vocabulary: ["sail"],
      illustrationPrompt: "A fox on a dock",
      characterIds: ["character-a"],
      settingIds: ["setting-a"],
      settingDescription: "A windy harbor",
    })

    saveBookSnapshot(ws, {
      ...snapshot!,
      pages: [page],
    })

    const before = ws.bookSnapshot(book.id)
    expect(before?.pages[0].selectedIllustrationId).toBeUndefined()

    const illustration = {
      id: "illustration-1",
      bookId: book.id,
      pageId: page.id,
      prompt: page.illustrationPrompt,
      model: "test-model",
      status: "generated" as const,
      updatedAt: "2026-05-10T00:00:00.000Z",
      assetUrl: "/illustrations/one.png",
    }
    ws.illustrations.upsert(illustration)

    const selected = selectPageIllustration(ws, book.id, page.id, illustration.id)
    const after = ws.bookSnapshot(book.id)

    expect(selected.selectedIllustrationId).toBe(illustration.id)
    expect(after?.pages[0].selectedIllustrationId).toBe(illustration.id)
    expect(after?.pages[0].title).toBe(page.title)
    expect(after?.pages[0].text).toBe(page.text)
    expect(after?.pages[0].phonics).toEqual(page.phonics)
    expect(after?.pages[0].vocabulary).toEqual(page.vocabulary)
    expect(after?.pages[0].illustrationPrompt).toBe(page.illustrationPrompt)
    expect(after?.pages[0].characterIds).toEqual(page.characterIds)
    expect(after?.pages[0].settingIds).toEqual(page.settingIds)
    expect(after?.pages[0].settingDescription).toBe(page.settingDescription)
  })

  it("refreshes derived decodability after manual page text saves", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, {
      title: "Manual Validation Refresh",
      phonicsFocus: ["short a"],
    })
    const snapshot = ws.bookSnapshot(book.id)!
    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: snapshot.world.id,
      order: 1,
      title: "Train",
      text: "Train train.",
      phonics: ["short a"],
    })

    saveBookSnapshot(ws, {
      ...snapshot,
      pages: [page],
    })

    expect(ws.bookSnapshot(book.id)?.decodability.summary.status).toBe("needs-review")

    updatePage(ws, book.id, page.id, {
      title: "A",
      text: "A.",
      phonics: ["short a"],
    })

    const refreshed = ws.bookSnapshot(book.id)
    expect(refreshed?.pages[0].text).toBe("A.")
    expect(refreshed?.decodability.summary.status).toBe("pass")
    expect(refreshed?.decodability.findings).toEqual([])
  })

  it("rejects illustration selections from another page or book", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const book = createBook(ws, { title: "Illustration Guardrails" })
    const otherBook = createBook(ws, { title: "Other Book" })
    const snapshot = ws.bookSnapshot(book.id)
    const otherSnapshot = ws.bookSnapshot(otherBook.id)
    expect(snapshot).toBeDefined()
    expect(otherSnapshot).toBeDefined()

    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: snapshot!.world.id,
      order: 1,
      title: "Page One",
      text: "Page one.",
    })
    const otherPage = makePage({
      id: "page-2",
      bookId: otherBook.id,
      worldId: otherSnapshot!.world.id,
      order: 1,
      title: "Other Page",
      text: "Other page.",
    })

    saveBookSnapshot(ws, {
      ...snapshot!,
      pages: [page],
    })
    saveBookSnapshot(ws, {
      ...otherSnapshot!,
      pages: [otherPage],
    })

    ws.illustrations.upsert({
      id: "illustration-page-2",
      bookId: otherBook.id,
      pageId: otherPage.id,
      prompt: otherPage.illustrationPrompt,
      model: "test-model",
      status: "generated",
      updatedAt: "2026-05-10T00:00:00.000Z",
      assetUrl: "/illustrations/two.png",
    })

    expect(() => selectPageIllustration(ws, book.id, page.id, "illustration-page-2")).toThrow(
      /Illustration illustration-page-2 not found for page page-1/,
    )
    expect(() => selectPageIllustration(ws, book.id, "missing-page", "illustration-page-2")).toThrow(
      /Page missing-page not found/,
    )
    expect(() => selectPageIllustration(ws, "missing-book", page.id, "illustration-page-2")).toThrow(
      /Book missing-book not found/,
    )
  })
})
