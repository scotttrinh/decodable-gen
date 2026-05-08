import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { createJsonlAdapter } from "@/data/adapters/jsonl/adapter"
import { createWorkspace } from "@/modules/workspace/facade"
import { buildAssetProjectDraft } from "@/modules/asset/prompt"
import { saveAssetProject } from "@/modules/asset/service"

describe("jsonl adapter", () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "decodable-gen-"))
  })

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true })
  })

  it("backfills missing entity buckets in an older index file", () => {
    const project = buildAssetProjectDraft({
      bookId: "book-1",
      worldId: "world-1",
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

    const ws = createWorkspace(createJsonlAdapter(tempDir))
    expect(() => saveAssetProject(ws, project)).not.toThrow()

    const data = ws.snapshot()
    expect(data.assetProjects.some((entry) => entry.id === project.id)).toBe(true)
  })

  it("normalizes legacy records into a default world", () => {
    const dataDir = join(tempDir, ".data")
    mkdirSync(dataDir, { recursive: true })
    const now = "2026-05-08T00:00:00.000Z"
    const legacyBook = {
      id: "book-legacy",
      slug: "legacy-book",
      title: "Legacy Book",
      subtitle: "Old format",
      summary: "Book stored before worlds existed.",
      readingLevel: "level-1",
      phonicsFocus: [],
      vocabularyFocus: [],
      targetPageCount: 6,
      activeDraftId: "draft-legacy",
      status: "draft",
      createdAt: now,
      updatedAt: now,
    }
    const legacyDraft = {
      id: "draft-legacy",
      bookId: "book-legacy",
      outline: [],
      pageOrder: ["page-legacy"],
      chapterOrder: [],
      illustrationNotes: [],
      exportFormats: ["web", "pdf"],
      notes: "",
      updatedAt: now,
    }
    const legacyPage = {
      id: "page-legacy",
      bookId: "book-legacy",
      chapterId: "chapter-legacy",
      order: 1,
      title: "Legacy Page",
      text: "Legacy text",
      phonics: [],
      vocabulary: [],
      illustrationPrompt: "",
      characterIds: ["character-legacy"],
      settingIds: ["setting-legacy"],
      updatedAt: now,
    }
    const legacyCharacter = {
      id: "character-legacy",
      bookId: "book-legacy",
      scope: "book",
      name: "Legacy Character",
      role: "",
      description: "",
      visualNotes: "",
      continuityNotes: "",
      updatedAt: now,
    }
    const legacySetting = {
      id: "setting-legacy",
      bookId: "book-legacy",
      scope: "book",
      name: "Legacy Setting",
      description: "",
      sensoryNotes: "",
      updatedAt: now,
    }
    const records = [
      { entityType: "book", entityId: legacyBook.id, revision: 1, timestamp: now, payload: legacyBook },
      { entityType: "draft", entityId: legacyDraft.id, revision: 1, timestamp: now, payload: legacyDraft },
      { entityType: "page", entityId: legacyPage.id, revision: 1, timestamp: now, payload: legacyPage },
      {
        entityType: "character",
        entityId: legacyCharacter.id,
        revision: 1,
        timestamp: now,
        payload: legacyCharacter,
      },
      {
        entityType: "setting",
        entityId: legacySetting.id,
        revision: 1,
        timestamp: now,
        payload: legacySetting,
      },
    ]
    writeFileSync(
      join(dataDir, "records.jsonl"),
      `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
    )

    const ws = createWorkspace(createJsonlAdapter(tempDir))
    const data = ws.snapshot()
    const worldId = data.worlds[0]?.id

    expect(data.worlds).toHaveLength(1)
    expect(worldId).toBeTruthy()
    expect(data.books[0].worldId).toBe(worldId)
    expect(data.pages[0].worldId).toBe(worldId)
    expect(data.characters[0].worldId).toBe(worldId)
    expect(data.settings[0].worldId).toBe(worldId)
  })
})
