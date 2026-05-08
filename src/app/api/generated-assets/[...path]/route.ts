import { readFile } from "node:fs/promises"

import { guessMediaTypeFromPath, resolveGeneratedAssetPath } from "@/modules/generation/assets-fs"

export async function GET(_request: Request, context: RouteContext<"/api/generated-assets/[...path]">) {
  const { path } = await context.params
  const relativePath = Array.isArray(path) ? path.join("/") : path
  const resolved = resolveGeneratedAssetPath(`/api/generated-assets/${relativePath}`)

  if (!resolved) {
    return new Response("Not found", { status: 404 })
  }

  try {
    const bytes = await readFile(resolved.filePath)
    return new Response(bytes, {
      headers: {
        "Content-Type": guessMediaTypeFromPath(resolved.filePath),
        "Cache-Control": "private, no-store",
      },
    })
  } catch {
    return new Response("Not found", { status: 404 })
  }
}
