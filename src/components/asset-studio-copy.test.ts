import { describe, expect, it } from "vitest"

import {
  getAssetStudioGenerationStatusLabel,
  getAssetStudioGenerationToast,
  getAssetStudioIntroCopy,
} from "@/components/asset-studio-copy"

describe("asset studio copy", () => {
  it("describes generate and adjust semantics without implying all generations promote", () => {
    expect(getAssetStudioIntroCopy(false)).toContain("initial reference image")
    expect(getAssetStudioIntroCopy(false)).toContain("Use as Reference")
    expect(getAssetStudioIntroCopy(true)).toContain("keeps the current reference unchanged")
    expect(getAssetStudioIntroCopy(true)).toContain("candidate images")
  })

  it("uses honest toast copy for reference and candidate results", () => {
    expect(getAssetStudioGenerationToast("generate", true)).toBe("Reference image created")
    expect(getAssetStudioGenerationToast("generate", false)).toBe("Candidate image created")
    expect(getAssetStudioGenerationToast("adjust", false)).toBe("Candidate image created")
  })

  it("labels generation history items by reference and candidate status", () => {
    expect(getAssetStudioGenerationStatusLabel({ id: "gen-1", parentGenerationId: undefined }, "gen-1")).toBe(
      "Current reference",
    )
    expect(getAssetStudioGenerationStatusLabel({ id: "gen-2", parentGenerationId: "gen-1" }, "gen-1")).toBe(
      "Candidate",
    )
    expect(getAssetStudioGenerationStatusLabel({ id: "gen-3", parentGenerationId: undefined }, "gen-1")).toBe(
      "Generated",
    )
  })
})
