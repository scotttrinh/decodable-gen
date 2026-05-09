import { describe, expect, it } from "vitest"
import { composeDetailedPrompt, defaultCharacterLayout, defaultSettingLayout } from "./prompts"

describe("composeDetailedPrompt", () => {
  it("composes a detailed character prompt with default layout", () => {
    const prompt = composeDetailedPrompt({
      kind: "character",
      name: "Mimi",
      description: "A small brave fox.",
      styleGuide: "Soft watercolor.",
      continuityNotes: "Always wears a blue scarf.",
      visualNotes: "Pointy ears.",
    })

    expect(prompt).toContain('Create a polished character reference sheet for "Mimi"')
    expect(prompt).toContain("Subject description:")
    expect(prompt).toContain("A small brave fox.")
    expect(prompt).toContain("Visual notes:")
    expect(prompt).toContain("Pointy ears.")
    expect(prompt).toContain("Illustration style guide:")
    expect(prompt).toContain("Soft watercolor.")
    expect(prompt).toContain("Panel plan:")
    expect(prompt).toContain("1. Full-body front view")
    expect(prompt).toContain("Always wears a blue scarf.")
    expect(prompt).toContain("Pose requirements:")
  })

  it("composes a detailed setting prompt with default layout", () => {
    const prompt = composeDetailedPrompt({
      kind: "setting",
      name: "The Blue Cave",
      description: "A glowing cavern.",
      styleGuide: "Cinematic lighting.",
      continuityNotes: "Crystal formations on the ceiling.",
      visualNotes: "Dripping water.",
    })

    expect(prompt).toContain('Create a polished landscape setting reference sheet for "The Blue Cave"')
    expect(prompt).toContain("Subject description:")
    expect(prompt).toContain("A glowing cavern.")
    expect(prompt).toContain("Sensory notes:")
    expect(prompt).toContain("Dripping water.")
    expect(prompt).toContain("Illustration style guide:")
    expect(prompt).toContain("Cinematic lighting.")
    expect(prompt).toContain("Panel plan:")
    expect(prompt).toContain("1. Wide establishing view")
    expect(prompt).toContain("Crystal formations on the ceiling.")
    expect(prompt).toContain("Scene requirements:")
  })
})
