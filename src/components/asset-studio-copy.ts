import type { ImageGeneration } from "@/modules/canon/types"

type GenerateMode = "generate" | "adjust"

export function getAssetStudioIntroCopy(hasReferenceImage: boolean) {
  if (hasReferenceImage) {
    return "Edit the canonical asset here. Generate creates new history entries for this subject and keeps the current reference unchanged. Adjust creates candidate images that stay in history until you promote one with Use as Reference."
  }

  return "Edit the canonical asset here. Generate creates the initial reference image for this subject. Adjust creates candidate images that stay in history until you promote one with Use as Reference."
}

export function getAssetStudioGenerationToast(mode: GenerateMode, promoted: boolean) {
  if (mode === "adjust") return "Candidate image created"
  return promoted ? "Reference image created" : "Candidate image created"
}

export function getAssetStudioGenerationStatusLabel(
  generation: Pick<ImageGeneration, "id" | "parentGenerationId">,
  currentReferenceGenerationId?: string,
) {
  if (currentReferenceGenerationId && generation.id === currentReferenceGenerationId) {
    return "Current reference"
  }

  if (generation.parentGenerationId) {
    return "Candidate"
  }

  return "Generated"
}
