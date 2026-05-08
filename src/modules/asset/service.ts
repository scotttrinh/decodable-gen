import {
  composeAssetPrompt,
  buildAssetProjectDraft,
  createAssetProjectVersionSnapshot,
} from "@/modules/asset/prompt"
import type {
  AssetProject,
  AssetProjectKind,
  AssetProjectVersion,
} from "@/modules/asset/types"
import type { Workspace } from "@/modules/workspace/facade"

function getNow() {
  return new Date().toISOString()
}

function resolveAssetIdFromProject(
  workspace: Workspace,
  project: Pick<AssetProject, "worldId" | "kind" | "name">,
) {
  const normalizedName = project.name.trim().toLowerCase()
  if (!normalizedName) return undefined
  if (project.kind === "character") {
    return workspace.characters
      .findAll()
      .find(
        (entry) =>
          entry.worldId === project.worldId && entry.name.trim().toLowerCase() === normalizedName,
      )?.id
  }
  return workspace.settings
    .findAll()
    .find(
      (entry) =>
        entry.worldId === project.worldId && entry.name.trim().toLowerCase() === normalizedName,
    )?.id
}

export function createAssetProject(
  workspace: Workspace,
  input: {
    bookId: string
    worldId: string
    assetId?: string
    kind: AssetProjectKind
    description?: string
    name?: string
  },
): AssetProject {
  workspace.ensureSeeded()
  const project = buildAssetProjectDraft(input)
  return workspace.assetProjects.upsert(project)
}

export function updateAssetProject(
  workspace: Workspace,
  assetProjectId: string,
  patch: Partial<AssetProject>,
): AssetProject {
  const project = workspace.assetProjects.find(assetProjectId)
  if (!project) throw new Error(`Asset project ${assetProjectId} not found`)

  const next: AssetProject = {
    ...project,
    ...patch,
    updatedAt: getNow(),
  }
  const shouldRecomposePrompt =
    patch.name !== undefined ||
    patch.description !== undefined ||
    patch.styleGuide !== undefined ||
    patch.layoutSpec !== undefined ||
    patch.continuityNotes !== undefined

  if (patch.assetId !== undefined) {
    next.assetId = patch.assetId || undefined
  }
  if (!next.assetId) {
    next.assetId = resolveAssetIdFromProject(workspace, next)
  }

  if (typeof patch.prompt === "string") {
    next.prompt = patch.prompt
  } else if (shouldRecomposePrompt) {
    next.prompt = composeAssetPrompt(next)
  }

  return workspace.assetProjects.upsert(next)
}

export function saveAssetProject(workspace: Workspace, project: AssetProject) {
  return workspace.assetProjects.upsert(project)
}

export function createAssetProjectVersion(
  workspace: Workspace,
  assetProjectId: string,
  label: string,
): AssetProjectVersion {
  const project = workspace.assetProjects.find(assetProjectId)
  if (!project) throw new Error(`Asset project ${assetProjectId} not found`)

  const now = getNow()
  const version: AssetProjectVersion = {
    id: `asset-project-version-${crypto.randomUUID()}`,
    assetProjectId,
    bookId: project.bookId,
    worldId: project.worldId,
    kind: project.kind,
    label,
    locked: false,
    snapshot: createAssetProjectVersionSnapshot(project),
    createdAt: now,
    updatedAt: now,
  }
  workspace.assetProjectVersions.upsert(version)
  workspace.assetProjects.upsert({
    ...project,
    latestVersionId: version.id,
    status: "published",
    updatedAt: now,
  })
  return version
}

export function restoreAssetProjectVersion(
  workspace: Workspace,
  versionId: string,
): AssetProject {
  const version = workspace.assetProjectVersions.find(versionId)
  if (!version) throw new Error(`Asset project version ${versionId} not found`)

  const restored: AssetProject = {
    ...version.snapshot.project,
    latestVersionId: version.id,
    status: "draft",
    updatedAt: getNow(),
  }
  return workspace.assetProjects.upsert(restored)
}

export function lockAssetProjectVersion(
  workspace: Workspace,
  versionId: string,
  locked: boolean,
): AssetProjectVersion {
  const version = workspace.assetProjectVersions.find(versionId)
  if (!version) throw new Error(`Asset project version ${versionId} not found`)
  return workspace.assetProjectVersions.upsert({
    ...version,
    locked,
    updatedAt: getNow(),
  })
}
