import { describe, expect, it } from "vitest"

import { createInMemoryAdapter } from "@/data/adapters/memory/adapter"
import { createWorkspace } from "@/modules/workspace/facade"
import { createBook, createVersionFromDraft, restoreVersion } from "@/modules/book/service"
import { createWorld } from "@/modules/world/service"
import { createCharacter, createSetting } from "@/modules/canon/service"

function freshWorkspace() {
  return createWorkspace(createInMemoryAdapter())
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
})
