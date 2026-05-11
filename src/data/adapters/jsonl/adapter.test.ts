import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { createJsonlAdapter } from "@/data/adapters/jsonl/adapter"
import { createWorkspace } from "@/modules/workspace/facade"
import { MigrationRunner } from "@/data/migrations/runner"

describe("jsonl adapter", () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "decodable-gen-"))
  })

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true })
  })

  it("migrates legacy records into canonical entities via the migration system", async () => {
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
      description: "A legacy character.",
      visualNotes: "Legacy visual notes.",
      continuityNotes: "Keep the lantern in both hands.",
      updatedAt: now,
    }
    const legacySetting = {
      id: "setting-legacy",
      bookId: "book-legacy",
      scope: "book",
      name: "Legacy Setting",
      description: "A legacy setting.",
      sensoryNotes: "Legacy sensory notes.",
      updatedAt: now,
    }
    const legacyAssetProject = {
      id: "asset-project-legacy",
      bookId: "book-legacy",
      worldId: "world-legacy",
      assetId: "character-migrated",
      kind: "character",
      status: "draft",
      name: "Migrated Character",
      description: "A migrated character.",
      styleGuide: "Legacy style guide.",
      layoutSpec: {
        canvas: { orientation: "portrait", aspectRatio: "4:5", labelPlacement: "bottom" },
        composition: "Legacy composition.",
        panels: [],
        annotationNotes: [],
      },
      continuityNotes: "Keep the lantern in both hands.",
      prompt: "Legacy prompt",
      generatedOutput: {
        kind: "character",
        prompt: "Legacy prompt",
        imageUrl: "/legacy.png",
        imagePath: "legacy.png",
        mediaType: "image/png",
        tweaks: "",
        model: "legacy-model",
      },
      latestVersionId: undefined,
      createdAt: now,
      updatedAt: now,
    }
    const legacyGenerationJob = {
      id: "job-legacy",
      bookId: "book-legacy",
      step: "asset-sheet",
      model: "legacy-model",
      prompt: "Legacy asset sheet prompt",
      parameters: { assetProjectId: "asset-project-legacy" },
      output: {},
      status: "complete",
      createdAt: now,
      updatedAt: now,
    }
    const records = [
      {
        entityType: "world",
        entityId: "world-legacy",
        revision: 1,
        timestamp: now,
        payload: {
          id: "world-legacy",
          name: "Legacy World",
          description: "Legacy world",
          createdAt: now,
          updatedAt: now,
        },
      },
      { entityType: "book", entityId: legacyBook.id, revision: 1, timestamp: now, payload: legacyBook },
      { entityType: "draft", entityId: legacyDraft.id, revision: 1, timestamp: now, payload: legacyDraft },
      { entityType: "chapter", entityId: "chapter-legacy", revision: 1, timestamp: now, payload: { id: "chapter-legacy" } },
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
      {
        entityType: "assetProject",
        entityId: legacyAssetProject.id,
        revision: 1,
        timestamp: now,
        payload: legacyAssetProject,
      },
      {
        entityType: "generationJob",
        entityId: legacyGenerationJob.id,
        revision: 1,
        timestamp: now,
        payload: legacyGenerationJob,
      },
    ]
    writeFileSync(
      join(dataDir, "records.jsonl"),
      `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
    )

    // Apply migrations
    const runner = new MigrationRunner(tempDir)
    await runner.up()

    const ws = createWorkspace(createJsonlAdapter(tempDir))
    const data = ws.snapshot()

    expect(data.books).toHaveLength(1)
    expect(data.drafts).toHaveLength(1)
    expect(data.pages).toHaveLength(1)
    expect(data.characters).toHaveLength(2)
    expect(data.settings).toHaveLength(1)
    expect(data.imageGenerations).toHaveLength(1)
    expect(data.generationJobs).toHaveLength(1)
    expect(data.generationJobs[0].step).toBe("illustrations")
    expect(data.characters.some((entry) => entry.id === legacyCharacter.id)).toBe(true)
    expect(data.characters.some((entry) => entry.id === "character-migrated")).toBe(true)
    expect(data.settings.some((entry) => entry.id === legacySetting.id)).toBe(true)
    expect(data.pages[0].worldId).toBe(data.worlds[0]?.id)
    expect(data.pages[0]).not.toHaveProperty("chapterId")
    expect(data.drafts[0]).not.toHaveProperty("chapterOrder")
  })

  it("keeps deleted entities out of findAll after a restart", async () => {
    const ws = createWorkspace(createJsonlAdapter({ rootDir: tempDir, skipMigrationGuard: true }))
    ws.ensureSeeded()
    const book = ws.books.findAll()[0]
    expect(book).toBeDefined()

    ws.pages.upsert({
      id: "page-temp",
      bookId: book!.id,
      worldId: book!.worldId,
      order: 99,
      title: "Temporary Page",
      text: "Temporary page",
      phonics: [],
      vocabulary: [],
      illustrationPrompt: "",
      characterIds: [],
      settingIds: [],
      updatedAt: "2026-05-10T00:00:00.000Z",
    })
    expect(ws.pages.findAll().some((page) => page.id === "page-temp")).toBe(true)

    ws.pages.delete("page-temp")

    const restarted = createWorkspace(createJsonlAdapter({ rootDir: tempDir, skipMigrationGuard: true }))
    expect(restarted.pages.findAll().some((page) => page.id === "page-temp")).toBe(false)
  })

  it("backfills canonical reference image generation ids during migration", async () => {
    const dataDir = join(tempDir, ".data")
    mkdirSync(dataDir, { recursive: true })
    const now = "2026-05-08T00:00:00.000Z"
    const legacyBook = {
      id: "book-legacy",
      slug: "legacy-book",
      title: "Legacy Book",
      subtitle: "Old format",
      summary: "Book stored before the rename.",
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
      bookId: legacyBook.id,
      outline: [],
      pageOrder: [],
      illustrationNotes: [],
      exportFormats: ["web", "pdf"],
      notes: "",
      updatedAt: now,
    }
    const legacyCharacter = {
      id: "character-legacy",
      worldId: "world-legacy",
      name: "Legacy Character",
      description: "A legacy character.",
      visualNotes: "Legacy visual notes.",
      continuityNotes: "Keep the lantern in both hands.",
      latestImageGenerationId: "character-generation-legacy",
      createdAt: now,
      updatedAt: now,
    }
    const legacySetting = {
      id: "setting-legacy",
      worldId: "world-legacy",
      name: "Legacy Setting",
      description: "A legacy setting.",
      sensoryNotes: "Legacy sensory notes.",
      continuityNotes: "Keep the windows open.",
      latestImageGenerationId: "setting-generation-legacy",
      createdAt: now,
      updatedAt: now,
    }
    const legacyVersion = {
      id: "version-legacy",
      bookId: legacyBook.id,
      label: "Legacy snapshot",
      locked: false,
      sourceDraftId: legacyDraft.id,
      snapshot: {
        world: {
          id: "world-legacy",
          name: "Legacy World",
          description: "Legacy world",
          createdAt: now,
          updatedAt: now,
        },
        book: legacyBook,
        draft: legacyDraft,
        pages: [],
        characters: [legacyCharacter],
        settings: [legacySetting],
        imageGenerations: [],
      },
      createdAt: now,
      updatedAt: now,
    }
    const records = [
      {
        entityType: "world",
        entityId: "world-legacy",
        revision: 1,
        timestamp: now,
        payload: {
          id: "world-legacy",
          name: "Legacy World",
          description: "Legacy world",
          createdAt: now,
          updatedAt: now,
        },
      },
      { entityType: "book", entityId: legacyBook.id, revision: 1, timestamp: now, payload: legacyBook },
      { entityType: "draft", entityId: legacyDraft.id, revision: 1, timestamp: now, payload: legacyDraft },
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
      {
        entityType: "version",
        entityId: legacyVersion.id,
        revision: 1,
        timestamp: now,
        payload: legacyVersion,
      },
    ]
    writeFileSync(
      join(dataDir, "records.jsonl"),
      `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
    )

    const runner = new MigrationRunner(tempDir)
    await runner.up()

    const migratedRecords = readFileSync(join(dataDir, "records.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { entityType: string; entityId: string; payload: Record<string, unknown> })

    const migratedCharacter = migratedRecords.find(
      (record) => record.entityType === "character" && record.entityId === legacyCharacter.id,
    )
    const migratedSetting = migratedRecords.find(
      (record) => record.entityType === "setting" && record.entityId === legacySetting.id,
    )
    const migratedVersion = migratedRecords.find(
      (record) => record.entityType === "version" && record.entityId === legacyVersion.id,
    )

    expect(migratedCharacter?.payload.referenceImageGenerationId).toBe("character-generation-legacy")
    expect(migratedCharacter?.payload).not.toHaveProperty("latestImageGenerationId")
    expect(migratedSetting?.payload.referenceImageGenerationId).toBe("setting-generation-legacy")
    expect(migratedSetting?.payload).not.toHaveProperty("latestImageGenerationId")

    const versionSnapshot = migratedVersion?.payload.snapshot as {
      characters?: Array<Record<string, unknown>>
      settings?: Array<Record<string, unknown>>
    }
    expect(versionSnapshot.characters?.[0]?.referenceImageGenerationId).toBe("character-generation-legacy")
    expect(versionSnapshot.characters?.[0]).not.toHaveProperty("latestImageGenerationId")
    expect(versionSnapshot.settings?.[0]?.referenceImageGenerationId).toBe("setting-generation-legacy")
    expect(versionSnapshot.settings?.[0]).not.toHaveProperty("latestImageGenerationId")

    const ws = createWorkspace(createJsonlAdapter(tempDir))
    expect(ws.characters.find(legacyCharacter.id)?.referenceImageGenerationId).toBe(
      "character-generation-legacy",
    )
    expect(ws.settings.find(legacySetting.id)?.referenceImageGenerationId).toBe("setting-generation-legacy")
    expect(ws.characters.find(legacyCharacter.id)).not.toHaveProperty("latestImageGenerationId")
    expect(ws.settings.find(legacySetting.id)).not.toHaveProperty("latestImageGenerationId")
  })
})
