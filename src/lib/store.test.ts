import { mkdtempSync, rmSync } from "node:fs"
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

    const book = workspace.books[0]
    const version = store.createVersionFromDraft(book.id, "QA freeze")
    const afterVersion = store.readWorkspace()
    expect(afterVersion.versions.some((entry) => entry.id === version.id)).toBe(true)
    expect(afterVersion.books[0].latestVersionId).toBe(version.id)

    const restoredDraft = store.restoreVersion(version.id)
    const afterRestore = store.readWorkspace()

    expect(restoredDraft.id).not.toBe(book.activeDraftId)
    expect(afterRestore.books[0].activeDraftId).toBe(restoredDraft.id)
    expect(afterRestore.versions.some((entry) => entry.id === version.id)).toBe(true)
  })
})

