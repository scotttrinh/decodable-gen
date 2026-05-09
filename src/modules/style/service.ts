import type { Style } from "@/modules/style/types"
import type { Workspace } from "@/modules/workspace/facade"

function makeSlug(value: string) {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `style-${crypto.randomUUID().slice(0, 8)}`
  )
}

function buildStyleId(name: string) {
  return `style-${makeSlug(name).slice(0, 32)}-${crypto.randomUUID().slice(0, 8)}`
}

export function createStyle(
  workspace: Workspace,
  input: {
    name: string
    description: string
    promptSnippet: string
    imageUrl?: string
  },
): Style {
  workspace.ensureSeeded()
  const now = new Date().toISOString()
  const style: Style = {
    id: buildStyleId(input.name),
    name: input.name.trim(),
    description: input.description.trim(),
    promptSnippet: input.promptSnippet.trim(),
    imageUrl: input.imageUrl?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  }
  return workspace.styles.upsert(style)
}

export function updateStyle(
  workspace: Workspace,
  styleId: string,
  patch: Partial<Omit<Style, "id" | "createdAt" | "updatedAt">>,
) {
  const style = workspace.styles.find(styleId)
  if (!style) throw new Error(`Style ${styleId} not found`)
  return workspace.styles.upsert({
    ...style,
    ...patch,
    updatedAt: new Date().toISOString(),
  })
}

export function deleteStyle(workspace: Workspace, styleId: string) {
  // Note: Repository doesn't have a delete yet, but we can implement it or just leave it for now.
  // For now, let's see if we need it.
}
