import { rmSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { saveGeneratedAssetFile } from "@/modules/generation/assets-fs"
import { createInMemoryAdapter } from "@/data/adapters/memory/adapter"
import { createBook, saveBookSnapshot } from "@/modules/book/service"
import { renderBookPdfBuffer } from "@/lib/pdf"
import { createWorld } from "@/modules/world/service"
import { createWorkspace } from "@/modules/workspace/facade"
import type { Page } from "@/modules/book/types"

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO6X3r8AAAAASUVORK5CYII=",
  "base64",
)

function makePage(
  overrides: Partial<Page> & Pick<Page, "id" | "bookId" | "worldId" | "order" | "title" | "text">,
): Page {
  return {
    phonics: [],
    vocabulary: [],
    illustrationPrompt: "",
    characterIds: [],
    settingIds: [],
    updatedAt: "2026-05-11T00:00:00.000Z",
    ...overrides,
  }
}

describe("renderBookPdfBuffer", () => {
  it("renders a PDF that includes the selected illustration bytes", async () => {
    const ws = createWorkspace(createInMemoryAdapter())
    ws.ensureSeeded()
    const world = createWorld(ws, { name: "PDF World" })
    const book = createBook(ws, { title: "PDF Book", worldId: world.id })
    const snapshot = ws.bookSnapshot(book.id)
    expect(snapshot).toBeDefined()

    const asset = saveGeneratedAssetFile({
      worldId: world.id,
      kind: "page",
      projectId: "page-1",
      mediaType: "image/png",
      bytes: tinyPng,
    })

    const page = makePage({
      id: "page-1",
      bookId: book.id,
      worldId: world.id,
      order: 1,
      title: "One",
      text: "The fox reads.",
      selectedIllustrationId: "illustration-1",
    })

    saveBookSnapshot(ws, {
      ...snapshot!,
      pages: [page],
    })

    ws.illustrations.upsert({
      id: "illustration-1",
      bookId: book.id,
      pageId: page.id,
      prompt: "A fox with a book",
      imageUrl: asset.url,
      imagePath: asset.relativePath,
      mediaType: asset.mediaType,
      model: "test-model",
      status: "generated",
      updatedAt: "2026-05-11T00:00:00.000Z",
    })

    try {
      const buffer = Buffer.from(await renderBookPdfBuffer(ws.bookSnapshot(book.id)!, ws.snapshot().illustrations))
      expect(buffer.byteLength).toBeGreaterThan(0)
      expect(buffer.subarray(0, 4).toString("utf8")).toBe("%PDF")
    } finally {
      rmSync(asset.filePath, { force: true })
    }
  })
})
