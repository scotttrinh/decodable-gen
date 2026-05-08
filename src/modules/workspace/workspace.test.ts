import { describe, expect, it } from "vitest"

import { createInMemoryAdapter } from "@/data/adapters/memory/adapter"
import { createWorkspace } from "@/modules/workspace/facade"
import {
  createBook,
  createVersionFromDraft,
  restoreVersion,
} from "@/modules/book/service"
import { createWorld } from "@/modules/world/service"
import { createCharacter } from "@/modules/canon/service"
import {
  createAssetProjectVersion,
  restoreAssetProjectVersion,
  saveAssetProject,
  updateAssetProject,
} from "@/modules/asset/service"
import { buildAssetProjectDraft } from "@/modules/asset/prompt"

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
    expect(data.assetProjects).toHaveLength(6)
    expect(data.assetProjectVersions).toHaveLength(0)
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

  it("versions and restores asset projects as self-contained snapshots", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const data = ws.snapshot()
    const project = data.assetProjects.find((entry) => entry.kind === "character")
    expect(project).toBeTruthy()
    if (!project) return

    const version = createAssetProjectVersion(ws, project.id, "Character polish")
    updateAssetProject(ws, project.id, {
      description: "Changed description",
      prompt: "manually edited prompt",
    })

    const restored = restoreAssetProjectVersion(ws, version.id)
    const afterRestore = ws.snapshot()

    expect(afterRestore.assetProjectVersions.some((entry) => entry.id === version.id)).toBe(true)
    expect(restored.description).toBe(project.description)
    expect(restored.prompt).toBe(project.prompt)
    expect(restored.latestVersionId).toBe(version.id)
    expect(afterRestore.assetProjects.find((entry) => entry.id === project.id)?.status).toBe(
      "draft",
    )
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

  it("creates worlds and auto-associates matching asset projects by name", () => {
    const ws = freshWorkspace()
    ws.ensureSeeded()
    const world = createWorld(ws, {
      name: "Moon Harbor",
      description: "A fresh world for a new story.",
      tagline: "Quiet harbor tales.",
    })
    const book = createBook(ws, { title: "Moon Harbor", worldId: world.id })
    const character = createCharacter(ws, {
      worldId: world.id,
      bookId: book.id,
      name: "Iris",
      description: "A lighthouse keeper.",
    })
    const project = buildAssetProjectDraft({
      bookId: book.id,
      worldId: world.id,
      kind: "character",
      name: "Iris",
      description: "A lighthouse keeper.",
    })

    saveAssetProject(ws, project)
    updateAssetProject(ws, project.id, { description: "Updated description" })

    const data = ws.snapshot()
    const storedProject = data.assetProjects.find((entry) => entry.id === project.id)

    expect(data.worlds.some((entry) => entry.id === world.id)).toBe(true)
    expect(storedProject?.assetId).toBe(character.id)
    expect(storedProject?.worldId).toBe(world.id)
  })
})
