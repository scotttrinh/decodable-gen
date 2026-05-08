import { describe, expect, it } from "vitest"

import { getBookletPageOrder } from "@/lib/booklet"
import type { Page } from "@/modules/book/types"

function page(order: number): Page {
  return {
    id: `page-${order}`,
    bookId: "book-1",
    worldId: "world-1",
    chapterId: "chapter-1",
    order,
    title: `Page ${order}`,
    text: `Text ${order}`,
    phonics: [],
    vocabulary: [],
    illustrationPrompt: "",
    characterIds: [],
    settingIds: [],
    updatedAt: "2026-05-08T00:00:00.000Z",
  }
}

describe("getBookletPageOrder", () => {
  it("pads to a multiple of four and returns imposed spreads", () => {
    const spreads = getBookletPageOrder([1, 2, 3, 4, 5, 6].map(page))

    expect(spreads).toHaveLength(4)
    expect(spreads.map((spread) => [spread.left.order, spread.right.order])).toEqual([
      [8, 1],
      [2, 7],
      [6, 3],
      [4, 5],
    ])
    expect(spreads[0].left.isBlank).toBe(true)
    expect(spreads[1].right.isBlank).toBe(true)
  })
})
