import { notFound } from "next/navigation"

import { AssetStudio } from "@/components/asset-studio"
import { getWorkspace } from "@/data/workspace-bootstrap"

export default async function WorldAssetsPage({
  params,
}: {
  params: Promise<{ worldId: string }>
}) {
  const ws = getWorkspace()
  ws.ensureSeeded()
  const { worldId } = await params
  const workspace = ws.view()
  const world = workspace.worlds.find((entry) => entry.id === worldId)
  if (!world) notFound()

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <section className="mb-4 rounded-[2rem] border bg-card/90 p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">World Assets</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">{world.name} reference sheets</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Use the world catalog to generate reference sheets, keep canon consistent, and link images back to the
          underlying character or setting record.
        </p>
      </section>
      <AssetStudio workspace={workspace} selectedWorldId={worldId} />
    </main>
  )
}
