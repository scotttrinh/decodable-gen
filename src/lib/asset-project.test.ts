import { existsSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

const originalCwd = process.cwd()

describe("asset project prompt and generation", () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "decodable-gen-"))
    process.chdir(tempDir)
  })

  afterEach(() => {
    process.chdir(originalCwd)
    rmSync(tempDir, { recursive: true, force: true })
  })

  it("composes the prompt from structured character and setting layouts", async () => {
    const { createAssetProject, composeAssetPrompt } = await import("./asset-project")

    const characterProject = createAssetProject({
      bookId: "book-1",
      worldId: "world-1",
      kind: "character",
      name: "Milo",
      description: "A kind child with a lantern.",
      continuityNotes: "Keep the lantern in both hands.",
    })
    const settingProject = createAssetProject({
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

  it("persists the generation job and structured output for an asset project", async () => {
    const store = await import("./store")
    const { createAssetProject } = await import("./asset-project")
    const { runAssetProjectGeneration } = await import("./generation")

    store.ensureSeededWorkspace()
    const project = createAssetProject({
      bookId: "book-1",
      worldId: "world-1",
      kind: "character",
      name: "Milo",
      description: "A kind child with a lantern.",
      continuityNotes: "Keep the lantern in both hands.",
    })
    store.upsertAssetProject(project)

    const result = await runAssetProjectGeneration(project)
    const workspace = store.readWorkspace()
    const latestJob = workspace.generationJobs.at(-1)
    const storedProject = workspace.assetProjects.find((entry) => entry.id === project.id)

    expect(latestJob?.step).toBe("asset-sheet")
    expect(latestJob?.prompt).toContain("polished character reference sheet")
    expect(latestJob?.output).toEqual(result.job.output)
    expect(storedProject && "imageUrl" in storedProject.generatedOutput ? storedProject.generatedOutput.imageUrl : "").toBeTruthy()
    if (storedProject && "imagePath" in storedProject.generatedOutput && storedProject.generatedOutput.imagePath) {
      expect(existsSync(join(tempDir, ".data", "generated-assets", storedProject.generatedOutput.imagePath))).toBe(true)
    }
  })
})
