import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, sep } from "node:path"

const GENERATED_ASSET_ROOT = join(process.cwd(), ".data", "generated-assets")

function ensureGeneratedAssetRoot() {
  if (!existsSync(GENERATED_ASSET_ROOT)) {
    mkdirSync(GENERATED_ASSET_ROOT, { recursive: true })
  }
}

function extensionForMediaType(mediaType: string) {
  switch (mediaType) {
    case "image/png":
      return "png"
    case "image/jpeg":
      return "jpg"
    case "image/webp":
      return "webp"
    case "image/svg+xml":
      return "svg"
    default:
      return "bin"
  }
}

export function buildGeneratedAssetRelativePath(input: {
  worldId: string
  kind: string
  projectId: string
  mediaType: string
}) {
  const fileName = `${crypto.randomUUID()}.${extensionForMediaType(input.mediaType)}`
  return join(input.worldId, input.kind, input.projectId, fileName)
}

export function buildGeneratedAssetUrl(relativePath: string) {
  return `/api/generated-assets/${relativePath.split(sep).join("/")}`
}

export function saveGeneratedAssetFile(input: {
  worldId: string
  kind: string
  projectId: string
  mediaType: string
  bytes: Uint8Array
}) {
  ensureGeneratedAssetRoot()
  const relativePath = buildGeneratedAssetRelativePath(input)
  const filePath = join(GENERATED_ASSET_ROOT, relativePath)
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, input.bytes)
  return {
    relativePath,
    filePath,
    url: buildGeneratedAssetUrl(relativePath),
    mediaType: input.mediaType,
  }
}

export function readGeneratedAssetFile(relativePath: string) {
  ensureGeneratedAssetRoot()
  const filePath = join(GENERATED_ASSET_ROOT, relativePath)
  if (!existsSync(filePath)) return undefined
  return {
    filePath,
    bytes: readFileSync(filePath),
  }
}

export function resolveGeneratedAssetPath(urlPath: string) {
  const normalized = urlPath.replace(/^\/+/, "")
  const parts = normalized.split("/").filter(Boolean)
  if (parts[0] !== "api" || parts[1] !== "generated-assets") return undefined
  const relativePath = parts.slice(2).join("/")
  if (!relativePath) return undefined
  return {
    relativePath,
    filePath: join(GENERATED_ASSET_ROOT, relativePath),
  }
}

export function guessMediaTypeFromPath(filePath: string) {
  if (filePath.endsWith(".png")) return "image/png"
  if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) return "image/jpeg"
  if (filePath.endsWith(".webp")) return "image/webp"
  if (filePath.endsWith(".svg")) return "image/svg+xml"
  return "application/octet-stream"
}
