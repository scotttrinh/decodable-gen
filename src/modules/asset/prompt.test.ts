import { describe, expect, it } from "vitest"

import { buildAssetProjectDraft, composeAssetPrompt } from "@/modules/asset/prompt"

describe("asset project prompt", () => {
  it("composes the prompt from structured character and setting layouts", () => {
    const characterProject = buildAssetProjectDraft({
      bookId: "book-1",
      worldId: "world-1",
      kind: "character",
      name: "Milo",
      description: "A kind child with a lantern.",
      continuityNotes: "Keep the lantern in both hands.",
    })
    const settingProject = buildAssetProjectDraft({
      bookId: "book-1",
      worldId: "world-1",
      kind: "setting",
      name: "Blue Cave",
      description: "A reflective tunnel with cool light.",
      continuityNotes: "Keep the stone tunnel and drips visible.",
    })

    const characterPrompt = composeAssetPrompt(characterProject)
    const settingPrompt = composeAssetPrompt(settingProject)

    expect(characterPrompt).toContain("polished character reference sheet")
    expect(characterPrompt).toContain("Full-body front view")
    expect(characterPrompt).toContain("Canonical continuity constraints")
    expect(settingPrompt).toContain("polished landscape setting reference sheet")
    expect(settingPrompt).toContain("Wide establishing view")
    expect(settingPrompt).toContain("Annotated spatial notes")
  })
})
