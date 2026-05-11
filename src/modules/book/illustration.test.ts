import { describe, expect, it } from "vitest"

import { getPageIllustrationDataUri } from "@/modules/book/illustration"
import { resolvePageIllustration } from "@/modules/book/illustration-selection"
import type { Illustration } from "@/modules/generation/types"

function makeIllustration(overrides: Partial<Illustration> & Pick<Illustration, "id" | "pageId" | "updatedAt">): Illustration {
  return {
    bookId: "book-1",
    prompt: "Prompt",
    model: "test-model",
    status: "generated",
    ...overrides,
  }
}

describe("page illustration resolution", () => {
  it("prefers the selected illustration, falls back to the newest page illustration, and handles missing files", () => {
    const older = makeIllustration({
      id: "illustration-older",
      pageId: "page-1",
      updatedAt: "2026-05-10T00:00:00.000Z",
    })
    const newer = makeIllustration({
      id: "illustration-newer",
      pageId: "page-1",
      updatedAt: "2026-05-10T00:01:00.000Z",
    })

    expect(
      resolvePageIllustration(
        {
          id: "page-1",
          order: 1,
          title: "Page One",
          selectedIllustrationId: "illustration-older",
        },
        [older, newer],
      )?.id,
    ).toBe("illustration-older")

    expect(
      resolvePageIllustration(
        {
          id: "page-1",
          order: 1,
          title: "Page One",
          selectedIllustrationId: "missing-illustration",
        },
        [older, newer],
      )?.id,
    ).toBe("illustration-newer")

    expect(
      resolvePageIllustration(
        {
          id: "page-1",
          order: 1,
          title: "Page One",
        },
        [],
      ),
    ).toBeUndefined()

    expect(
      getPageIllustrationDataUri({
        ...newer,
        imagePath: "missing/generated-asset.png",
      }),
    ).toBeUndefined()
  })
})
