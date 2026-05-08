import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

const originalCwd = process.cwd()

describe("store behavior", () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "decodable-gen-"))
    process.chdir(tempDir)
  })

  afterEach(() => {
    process.chdir(originalCwd)
    rmSync(tempDir, { recursive: true, force: true })
  })

  it("seeds the workspace and preserves draft/version flow", async () => {
    const store = await import("./store")

    store.ensureSeededWorkspace()
    const workspace = store.readWorkspace()

    expect(workspace.books).toHaveLength(1)
    expect(workspace.drafts).toHaveLength(1)
    expect(workspace.versions).toHaveLength(1)
    expect(workspace.assetProjects).toHaveLength(6)
    expect(workspace.assetProjectVersions).toHaveLength(0)

    const book = workspace.books[0]
    const version = store.createVersionFromDraft(book.id, "QA freeze")
    const afterVersion = store.readWorkspace()
    expect(afterVersion.versions.some((entry) => entry.id === version.id)).toBe(true)
    expect(afterVersion.books[0].latestVersionId).toBe(version.id)
    expect(afterVersion.books[0].status).toBe("published")

    const restoredDraft = store.restoreVersion(version.id)
    const afterRestore = store.readWorkspace()

    expect(restoredDraft.id).not.toBe(book.activeDraftId)
    expect(afterRestore.books[0].activeDraftId).toBe(restoredDraft.id)
    expect(afterRestore.books[0].status).toBe("draft")
    expect(afterRestore.versions.some((entry) => entry.id === version.id)).toBe(true)
  })

  it("versions and restores asset projects as self-contained snapshots", async () => {
    const store = await import("./store")

    store.ensureSeededWorkspace()
    const workspace = store.readWorkspace()
    const project = workspace.assetProjects.find((entry) => entry.kind === "character")
    expect(project).toBeTruthy()
    if (!project) return

    const version = store.createAssetProjectVersion(project.id, "Character polish")
    store.updateAssetProjectRecord(project.id, {
      description: "Changed description",
      prompt: "manually edited prompt",
    })

    const restored = store.restoreAssetProjectVersion(version.id)
    const afterRestore = store.readWorkspace()

    expect(afterRestore.assetProjectVersions.some((entry) => entry.id === version.id)).toBe(true)
    expect(restored.description).toBe(project.description)
    expect(restored.prompt).toBe(project.prompt)
    expect(restored.latestVersionId).toBe(version.id)
    expect(afterRestore.assetProjects.find((entry) => entry.id === project.id)?.status).toBe("draft")
  })

  it("creates blank draft books ready for editing", async () => {
    const store = await import("./store")

    store.ensureSeededWorkspace()
    const book = store.createBook({ title: "Fresh Draft" })
    const workspace = store.readWorkspace()
    const created = workspace.books.find((entry) => entry.id === book.id)
    const draft = workspace.drafts.find((entry) => entry.id === book.activeDraftId)

    expect(created?.status).toBe("draft")
    expect(created?.title).toBe("Fresh Draft")
    expect(draft?.bookId).toBe(book.id)
    expect(draft?.pageOrder).toHaveLength(0)
  })

  it("backfills missing entity buckets in an older index file", async () => {
    const { createAssetProject } = await import("./asset-project")
    const store = await import("./store")

    const project = createAssetProject({
      bookId: "book-1",
      kind: "character",
      name: "Milo",
      description: "A kind child with a lantern.",
      continuityNotes: "Keep the lantern in both hands.",
    })

    const dataDir = join(tempDir, ".data")
    const indexPath = join(dataDir, "index.json")
    const recordsPath = join(dataDir, "records.jsonl")
    mkdirSync(dataDir, { recursive: true })
    const legacyRecord = {
      entityType: "assetProject",
      entityId: project.id,
      revision: 1,
      timestamp: project.createdAt,
      payload: project,
    }
    const legacyIndex = {
      updatedAt: project.updatedAt,
      latestByEntityKey: {},
      entityIdsByType: {
        book: [],
        draft: [],
        version: [],
        chapter: [],
        page: [],
        character: [],
        setting: [],
        illustration: [],
        generationJob: [],
      },
    }
    writeFileSync(recordsPath, `${JSON.stringify(legacyRecord)}\n`)
    writeFileSync(indexPath, `${JSON.stringify(legacyIndex, null, 2)}\n`)

    expect(() => store.upsertAssetProject(project)).not.toThrow()

    const workspace = store.readWorkspace()
    expect(workspace.assetProjects.some((entry) => entry.id === project.id)).toBe(true)
  })
})
