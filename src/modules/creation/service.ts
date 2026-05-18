import { generateObject } from "ai"
import { z } from "zod"

import { resolveOgFocusPhonics } from "@/modules/book/og-focuses"
import { createBook, saveBookSnapshot, updateDraftNotes } from "@/modules/book/service"
import type { BookSnapshot, Page } from "@/modules/book/types"
import type { Character, Setting } from "@/modules/canon/types"
import {
  acceptBookPlanInputSchema,
  acceptWorldPlanInputSchema,
  bookPlanSchema,
  forgeCharacterSchema,
  forgeSettingSchema,
  generateBookPlanInputSchema,
  generateWorldPlanInputSchema,
  outlineBeatSchema,
  worldPlanSchema,
  type BookPlan,
  type CreationCommand,
  type CreationEvent,
  type WorldPlan,
} from "@/modules/creation/types"
import { recordGenerationJob, runGenerationStep } from "@/modules/generation/service"
import type { GenerationJob } from "@/modules/generation/types"
import type { Workspace } from "@/modules/workspace/facade"
import { getGenerationModel, getGenerationModelId } from "@/lib/ai-config"
import type { GenerationModelTarget } from "@/lib/ai-config"

function now() {
  return new Date().toISOString()
}

function cleanList(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
}

function slugFragment(value: string) {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28) || crypto.randomUUID().slice(0, 8)
  )
}

function makeWorldId(name: string) {
  return `world-${slugFragment(name)}-${crypto.randomUUID().slice(0, 8)}`
}

function makeJob(input: {
  kind: string
  modelTarget: GenerationModelTarget
  subject?: GenerationJob["subject"]
  prompt: string
  parameters: Record<string, unknown>
  output?: unknown
  status?: GenerationJob["status"]
}): GenerationJob {
  const timestamp = now()
  return {
    id: `job-${crypto.randomUUID()}`,
    kind: input.kind,
    subject: input.subject,
    model: getGenerationModelId(input.modelTarget),
    prompt: input.prompt,
    parameters: input.parameters,
    output: input.output ?? {},
    status: input.status ?? "running",
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

function completeJob(workspace: Workspace, job: GenerationJob, output: unknown, status: GenerationJob["status"] = "complete") {
  return recordGenerationJob(workspace, {
    ...job,
    output,
    status,
    updatedAt: now(),
  })
}

function createCommand(
  workspace: Workspace,
  input: Pick<CreationCommand, "kind" | "prompt" | "options" | "sourceJobIds">,
) {
  const timestamp = now()
  return workspace.creationCommands.upsert({
    id: `command-${crypto.randomUUID()}`,
    kind: input.kind,
    prompt: input.prompt,
    options: input.options,
    status: "running",
    sourceJobIds: input.sourceJobIds,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
}

function finishCommand(
  workspace: Workspace,
  command: CreationCommand,
  status: CreationCommand["status"],
  result?: Record<string, unknown>,
  error?: string,
) {
  const updated = workspace.creationCommands.upsert({
    ...command,
    status,
    result,
    error,
    updatedAt: now(),
  })
  emitEvent(workspace, {
    commandId: command.id,
    type: status === "completed" ? "command.completed" : "command.failed",
    subject: { type: "command", id: command.id },
    payload: status === "completed" ? (result ?? {}) : { error: error ?? "Command failed", ...(result ?? {}) },
  })
  return updated
}

function emitEvent(
  workspace: Workspace,
  input: Omit<CreationEvent, "id" | "createdAt">,
) {
  return workspace.creationEvents.upsert({
    id: `event-${crypto.randomUUID()}`,
    createdAt: now(),
    ...input,
  })
}

function fallbackWorldPlan(input: z.infer<typeof generateWorldPlanInputSchema>): WorldPlan {
  const worldId = makeWorldId(input.workingName || input.prompt)
  const densityCounts = {
    light: { characters: 2, settings: 2 },
    balanced: { characters: 4, settings: 3 },
    rich: { characters: 6, settings: 5 },
  }[input.density]
  const baseName = input.workingName?.trim() || "Untitled World"
  return {
    jobId: "",
    prompt: input.prompt,
    density: input.density,
    world: {
      id: worldId,
      name: baseName,
      description: `A story world shaped around: ${input.prompt}`,
      tagline: "A reusable canon for decodable stories.",
      genre: "Early reader",
      audience: "Young readers",
      styleGuide: "Warm, clear, child-friendly illustrations with consistent character silhouettes.",
      canonNotes: "Keep locations, character relationships, and visual details consistent across books.",
      coverImageUrl: undefined,
    },
    characters: Array.from({ length: densityCounts.characters }, (_, index) => ({
      id: `character-${crypto.randomUUID()}`,
      worldId,
      name: index === 0 ? "Main Character" : `Supporting Character ${index}`,
      description: "A reusable character for this world.",
      role: index === 0 ? "main" : "supporting",
      visualNotes: "Simple, recognizable shape and colors.",
      continuityNotes: "Keep appearance and personality consistent.",
    })),
    settings: Array.from({ length: densityCounts.settings }, (_, index) => ({
      id: `setting-${crypto.randomUUID()}`,
      worldId,
      name: index === 0 ? "Anchor Setting" : `Useful Setting ${index}`,
      description: "A reusable location for this world.",
      sensoryNotes: "Clear, concrete details suitable for young readers.",
      continuityNotes: "Keep layout and key props consistent.",
    })),
  }
}

export async function generateWorldPlan(workspace: Workspace, rawInput: unknown) {
  workspace.ensureSeeded()
  const input = generateWorldPlanInputSchema.parse(rawInput)
  const fallback = fallbackWorldPlan(input)
  const prompt = [
    `Create a reusable decodable-story world plan from this author prompt: ${input.prompt}`,
    `Working name: ${input.workingName || "none"}. Canon density: ${input.density}.`,
    "Return domain records only. Use the provided server ids exactly.",
  ].join("\n")
  const job = makeJob({
    kind: "world.plan",
    modelTarget: "spec",
    subject: { type: "world", id: fallback.world.id },
    prompt,
    parameters: input,
  })
  recordGenerationJob(workspace, job)

  const planSeed = {
    ...fallback,
    jobId: job.id,
  }
  try {
    const result = await generateObject({
      model: getGenerationModel("spec"),
      schema: worldPlanSchema,
      prompt: `${prompt}\n\nSeed object with immutable ids:\n${JSON.stringify(planSeed)}`,
    })
    const parsed = worldPlanSchema.parse({
      ...result.object,
      jobId: job.id,
      prompt: input.prompt,
      density: input.density,
      world: { ...result.object.world, id: fallback.world.id },
      characters: result.object.characters.map((character, index) => ({
        ...character,
        id: fallback.characters[index]?.id ?? `character-${crypto.randomUUID()}`,
        worldId: fallback.world.id,
      })),
      settings: result.object.settings.map((setting, index) => ({
        ...setting,
        id: fallback.settings[index]?.id ?? `setting-${crypto.randomUUID()}`,
        worldId: fallback.world.id,
      })),
    })
    completeJob(workspace, job, parsed)
    return parsed
  } catch (error) {
    const parsed = worldPlanSchema.parse(planSeed)
    completeJob(workspace, job, {
      ...parsed,
      fallbackReason: error instanceof Error ? error.message : "Generation failed",
    })
    return parsed
  }
}

export function acceptWorldPlan(workspace: Workspace, rawInput: unknown) {
  workspace.ensureSeeded()
  const input = acceptWorldPlanInputSchema.parse(rawInput)
  const acceptedCharacterIds = new Set(input.acceptedCharacterIds)
  const acceptedSettingIds = new Set(input.acceptedSettingIds)
  const command = createCommand(workspace, {
    kind: "world-forge",
    prompt: input.plan.prompt,
    options: { density: input.plan.density },
    sourceJobIds: [input.plan.jobId],
  })
  try {
    const timestamp = now()
    const world = workspace.worlds.upsert({
      ...input.plan.world,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    emitEvent(workspace, {
      commandId: command.id,
      type: "world.created",
      subject: { type: "world", id: world.id },
      payload: { name: world.name },
    })

    for (const character of input.plan.characters.filter((entry) => acceptedCharacterIds.has(entry.id))) {
      workspace.characters.upsert({
        ...character,
        referenceImageUrl: undefined,
        referenceImageGenerationId: undefined,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      emitEvent(workspace, {
        commandId: command.id,
        type: "character.created",
        subject: { type: "character", id: character.id },
        payload: { worldId: world.id, name: character.name },
      })
    }

    for (const setting of input.plan.settings.filter((entry) => acceptedSettingIds.has(entry.id))) {
      workspace.settings.upsert({
        ...setting,
        referenceImageUrl: undefined,
        referenceImageGenerationId: undefined,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      emitEvent(workspace, {
        commandId: command.id,
        type: "setting.created",
        subject: { type: "setting", id: setting.id },
        payload: { worldId: world.id, name: setting.name },
      })
    }

    finishCommand(workspace, command, "completed", { worldId: world.id })
    return { worldId: world.id, commandId: command.id }
  } catch (error) {
    const message = error instanceof Error ? error.message : "World acceptance failed"
    finishCommand(workspace, command, "failed", undefined, message)
    throw error
  }
}

function fallbackBookPlan(
  workspace: Workspace,
  input: z.infer<typeof generateBookPlanInputSchema>,
): BookPlan {
  const world = workspace.worlds.find(input.worldId)
  if (!world) throw new Error(`World ${input.worldId} not found`)
  const worldCharacters = workspace.characters.findAll().filter((character) => character.worldId === world.id)
  const worldSettings = workspace.settings.findAll().filter((setting) => setting.worldId === world.id)
  const selectedCharacterIds = cleanList([
    ...input.mustIncludeCharacterIds,
    ...worldCharacters.slice(0, 2).map((character) => character.id),
  ]).filter((id) => worldCharacters.some((character) => character.id === id))
  const selectedSettingIds = cleanList([
    ...input.mustIncludeSettingIds,
    ...worldSettings.slice(0, 1).map((setting) => setting.id),
  ]).filter((id) => worldSettings.some((setting) => setting.id === id))
  const phonicsFocus = cleanList([...resolveOgFocusPhonics(input.ogFocusIds), ...input.manualPhonics])
  return {
    jobId: "",
    prompt: input.prompt,
    worldId: world.id,
    book: {
      title: "Untitled Story",
      subtitle: `A ${world.name} decodable story`,
      summary: input.prompt,
      readingLevel: input.readingLevel,
      phonicsFocus,
      vocabularyFocus: cleanList(input.manualVocabulary),
      targetPageCount: input.targetPageCount,
    },
    selectedCharacterIds,
    selectedSettingIds,
    proposedCharacters: [],
    proposedSettings: [],
    outline: Array.from({ length: input.targetPageCount }, (_, index) => ({
      id: `beat-${crypto.randomUUID()}`,
      order: index + 1,
      title: `Page ${index + 1}`,
      summary: `Story beat ${index + 1} for: ${input.prompt}`,
      characterIds: selectedCharacterIds,
      settingIds: selectedSettingIds,
    })),
  }
}

export async function generateBookPlan(workspace: Workspace, rawInput: unknown) {
  workspace.ensureSeeded()
  const input = generateBookPlanInputSchema.parse(rawInput)
  const fallback = fallbackBookPlan(workspace, input)
  const world = workspace.worlds.find(input.worldId)
  if (!world) throw new Error(`World ${input.worldId} not found`)
  const worldCharacters = workspace.characters.findAll().filter((character) => character.worldId === world.id)
  const worldSettings = workspace.settings.findAll().filter((setting) => setting.worldId === world.id)
  const prompt = [
    `Create a story plan for world "${world.name}" from this prompt: ${input.prompt}`,
    `Reading level: ${input.readingLevel}. Target pages: ${input.targetPageCount}.`,
    `Existing characters: ${worldCharacters.map((character) => `${character.name} (${character.id})`).join(", ") || "none"}.`,
    `Existing settings: ${worldSettings.map((setting) => `${setting.name} (${setting.id})`).join(", ") || "none"}.`,
    "Select existing assets by id and propose new assets only when useful. Do not overwrite existing assets.",
  ].join("\n")
  const job = makeJob({
    kind: "book.plan",
    modelTarget: "outline",
    subject: { type: "world", id: world.id },
    prompt,
    parameters: input,
  })
  recordGenerationJob(workspace, job)

  const planSeed = { ...fallback, jobId: job.id }
  try {
    const result = await generateObject({
      model: getGenerationModel("outline"),
      schema: bookPlanSchema,
      prompt: `${prompt}\n\nSeed object with immutable ids and required options:\n${JSON.stringify(planSeed)}`,
    })
    const existingCharacterIds = new Set(worldCharacters.map((character) => character.id))
    const existingSettingIds = new Set(worldSettings.map((setting) => setting.id))
    const proposedCharacterIds = new Map(
      result.object.proposedCharacters.map((character) => [character.id, `character-${crypto.randomUUID()}`]),
    )
    const proposedSettingIds = new Map(
      result.object.proposedSettings.map((setting) => [setting.id, `setting-${crypto.randomUUID()}`]),
    )
    const proposedCharacters = result.object.proposedCharacters.map((character) => ({
      ...character,
      id: proposedCharacterIds.get(character.id) ?? `character-${crypto.randomUUID()}`,
      worldId: world.id,
    }))
    const proposedSettings = result.object.proposedSettings.map((setting) => ({
      ...setting,
      id: proposedSettingIds.get(setting.id) ?? `setting-${crypto.randomUUID()}`,
      worldId: world.id,
    }))
    const plan = bookPlanSchema.parse({
      ...result.object,
      jobId: job.id,
      prompt: input.prompt,
      worldId: world.id,
      book: {
        ...result.object.book,
        readingLevel: input.readingLevel,
        targetPageCount: input.targetPageCount,
        phonicsFocus: cleanList([...result.object.book.phonicsFocus, ...fallback.book.phonicsFocus]),
        vocabularyFocus: cleanList([...result.object.book.vocabularyFocus, ...fallback.book.vocabularyFocus]),
      },
      selectedCharacterIds: cleanList([
        ...input.mustIncludeCharacterIds,
        ...result.object.selectedCharacterIds,
      ]).filter((id) => existingCharacterIds.has(id)),
      selectedSettingIds: cleanList([
        ...input.mustIncludeSettingIds,
        ...result.object.selectedSettingIds,
      ]).filter((id) => existingSettingIds.has(id)),
      proposedCharacters,
      proposedSettings,
      outline: result.object.outline.map((beat, index) => ({
        ...beat,
        id: beat.id || `beat-${crypto.randomUUID()}`,
        order: index + 1,
        characterIds: cleanList(
          beat.characterIds.map((id) => proposedCharacterIds.get(id) ?? id),
        ).filter(
          (id) => existingCharacterIds.has(id) || proposedCharacters.some((character) => character.id === id),
        ),
        settingIds: cleanList(
          beat.settingIds.map((id) => proposedSettingIds.get(id) ?? id),
        ).filter(
          (id) => existingSettingIds.has(id) || proposedSettings.some((setting) => setting.id === id),
        ),
      })),
    })
    completeJob(workspace, job, plan)
    return plan
  } catch (error) {
    const plan = bookPlanSchema.parse(planSeed)
    completeJob(workspace, job, {
      ...plan,
      fallbackReason: error instanceof Error ? error.message : "Generation failed",
    })
    return plan
  }
}

function makePlaceholderPages(snapshot: BookSnapshot, outline: z.infer<typeof outlineBeatSchema>[]): Page[] {
  return outline.map((beat, index) => ({
    id: `page-${crypto.randomUUID()}`,
    bookId: snapshot.book.id,
    worldId: snapshot.world.id,
    order: index + 1,
    title: beat.title,
    text: beat.summary,
    phonics: snapshot.book.phonicsFocus,
    vocabulary: snapshot.book.vocabularyFocus,
    illustrationPrompt: `Illustrate ${beat.summary}`,
    characterIds: beat.characterIds,
    settingIds: beat.settingIds,
    updatedAt: now(),
  }))
}

export async function acceptBookPlan(workspace: Workspace, rawInput: unknown) {
  workspace.ensureSeeded()
  const input = acceptBookPlanInputSchema.parse(rawInput)
  const acceptedCharacterIds = new Set(input.acceptedProposedCharacterIds)
  const acceptedSettingIds = new Set(input.acceptedProposedSettingIds)
  const command = createCommand(workspace, {
    kind: "story-forge",
    prompt: input.plan.prompt,
    options: { worldId: input.plan.worldId, targetPageCount: input.plan.book.targetPageCount },
    sourceJobIds: [input.plan.jobId],
  })

  let bookId: string | undefined
  try {
    const timestamp = now()
    const selectedCharacterIds = [...input.plan.selectedCharacterIds]
    const selectedSettingIds = [...input.plan.selectedSettingIds]

    for (const character of input.plan.proposedCharacters.filter((entry) => acceptedCharacterIds.has(entry.id))) {
      workspace.characters.upsert({
        ...character,
        referenceImageUrl: undefined,
        referenceImageGenerationId: undefined,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      selectedCharacterIds.push(character.id)
      emitEvent(workspace, {
        commandId: command.id,
        type: "character.created",
        subject: { type: "character", id: character.id },
        payload: { worldId: input.plan.worldId, name: character.name },
      })
    }

    for (const setting of input.plan.proposedSettings.filter((entry) => acceptedSettingIds.has(entry.id))) {
      workspace.settings.upsert({
        ...setting,
        referenceImageUrl: undefined,
        referenceImageGenerationId: undefined,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      selectedSettingIds.push(setting.id)
      emitEvent(workspace, {
        commandId: command.id,
        type: "setting.created",
        subject: { type: "setting", id: setting.id },
        payload: { worldId: input.plan.worldId, name: setting.name },
      })
    }

    for (const characterId of input.plan.selectedCharacterIds) {
      emitEvent(workspace, {
        commandId: command.id,
        type: "character.selected",
        subject: { type: "character", id: characterId },
        payload: { worldId: input.plan.worldId },
      })
    }
    for (const settingId of input.plan.selectedSettingIds) {
      emitEvent(workspace, {
        commandId: command.id,
        type: "setting.selected",
        subject: { type: "setting", id: settingId },
        payload: { worldId: input.plan.worldId },
      })
    }

    const book = createBook(workspace, {
      worldId: input.plan.worldId,
      title: input.plan.book.title,
      subtitle: input.plan.book.subtitle,
      summary: input.plan.book.summary,
      readingLevel: input.plan.book.readingLevel,
      phonicsFocus: input.plan.book.phonicsFocus,
      vocabularyFocus: input.plan.book.vocabularyFocus,
      targetPageCount: input.plan.book.targetPageCount,
    })
    bookId = book.id
    emitEvent(workspace, {
      commandId: command.id,
      type: "book.created",
      subject: { type: "book", id: book.id },
      payload: { worldId: book.worldId, title: book.title },
    })

    updateDraftNotes(
      workspace,
      book.id,
      "",
      input.plan.outline.map((beat) => `${beat.title}: ${beat.summary}`),
      [],
      ["web", "pdf"],
    )
    const snapshot = workspace.bookSnapshot(book.id)
    if (!snapshot) throw new Error(`Book ${book.id} not found after creation`)
    saveBookSnapshot(workspace, {
      ...snapshot,
      pages: makePlaceholderPages(snapshot, input.plan.outline),
    })

    const pageResult = await runGenerationStep(workspace, workspace.bookSnapshot(book.id)!, "pages", {
      storyPrompt: input.plan.prompt,
      characterIds: cleanList(selectedCharacterIds),
      settingIds: cleanList(selectedSettingIds),
    })
    for (const page of pageResult.snapshot.pages) {
      emitEvent(workspace, {
        commandId: command.id,
        type: "page.created",
        subject: { type: "page", id: page.id },
        payload: { bookId: book.id, order: page.order },
      })
    }

    finishCommand(workspace, command, "completed", { bookId: book.id, pageJobId: pageResult.job.id })
    return { bookId: book.id, commandId: command.id, status: "completed" as const }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Book acceptance failed"
    finishCommand(workspace, command, "failed", bookId ? { bookId } : undefined, message)
    if (bookId) return { bookId, commandId: command.id, status: "failed" as const, error: message }
    throw error
  }
}

export function serializeExistingAssets(characters: Character[], settings: Setting[]) {
  return {
    characters: characters.map((character) => forgeCharacterSchema.parse(character)),
    settings: settings.map((setting) => forgeSettingSchema.parse(setting)),
  }
}
