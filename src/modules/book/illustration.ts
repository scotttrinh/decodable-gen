import { Buffer } from "node:buffer"

import { guessMediaTypeFromPath, readGeneratedAssetFile } from "@/modules/generation/assets-fs"
import type { Illustration } from "@/modules/generation/types"

export function getPageIllustrationDataUri(illustration?: Illustration) {
  if (!illustration) return undefined

  if (illustration.assetUrl?.startsWith("data:")) return illustration.assetUrl
  if (!illustration.imagePath) return undefined

  const file = readGeneratedAssetFile(illustration.imagePath)
  if (!file) return undefined

  const mediaType = illustration.mediaType ?? guessMediaTypeFromPath(file.filePath)
  return `data:${mediaType};base64,${Buffer.from(file.bytes).toString("base64")}`
}
