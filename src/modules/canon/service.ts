import type { Character, Setting } from "@/modules/canon/types"
import type { Workspace } from "@/modules/workspace/facade"

export function createCharacter(
  workspace: Workspace,
  input: {
    worldId: string
    bookId?: string
    name?: string
    role?: string
    description?: string
    visualNotes?: string
    continuityNotes?: string
    referenceImageUrl?: string
    scope?: Character["scope"]
  },
): Character {
  workspace.ensureSeeded()
  const now = new Date().toISOString()
  const character: Character = {
    id: `character-${crypto.randomUUID()}`,
    bookId: input.bookId ?? "",
    worldId: input.worldId,
    scope: input.scope ?? "global",
    name: input.name?.trim() || "Untitled Character",
    role: input.role?.trim() || "",
    description: input.description?.trim() || "",
    visualNotes: input.visualNotes?.trim() || "",
    continuityNotes: input.continuityNotes?.trim() || "",
    referenceImageUrl: input.referenceImageUrl?.trim() || undefined,
    updatedAt: now,
  }
  return workspace.characters.upsert(character)
}

export function createSetting(
  workspace: Workspace,
  input: {
    worldId: string
    bookId?: string
    name?: string
    description?: string
    sensoryNotes?: string
    referenceImageUrl?: string
    scope?: Setting["scope"]
  },
): Setting {
  workspace.ensureSeeded()
  const now = new Date().toISOString()
  const setting: Setting = {
    id: `setting-${crypto.randomUUID()}`,
    bookId: input.bookId ?? "",
    worldId: input.worldId,
    scope: input.scope ?? "global",
    name: input.name?.trim() || "Untitled Setting",
    description: input.description?.trim() || "",
    sensoryNotes: input.sensoryNotes?.trim() || "",
    referenceImageUrl: input.referenceImageUrl?.trim() || undefined,
    updatedAt: now,
  }
  return workspace.settings.upsert(setting)
}

export function updateCharacter(
  workspace: Workspace,
  bookId: string,
  characterId: string,
  patch: Partial<Character>,
) {
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const character = snapshot.characters.find((entry) => entry.id === characterId)
  if (!character) throw new Error(`Character ${characterId} not found`)
  return workspace.characters.upsert({
    ...character,
    ...patch,
    updatedAt: new Date().toISOString(),
  })
}

export function updateSetting(
  workspace: Workspace,
  bookId: string,
  settingId: string,
  patch: Partial<Setting>,
) {
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const setting = snapshot.settings.find((entry) => entry.id === settingId)
  if (!setting) throw new Error(`Setting ${settingId} not found`)
  return workspace.settings.upsert({
    ...setting,
    ...patch,
    updatedAt: new Date().toISOString(),
  })
}
