import { AssetStudio } from "@/components/asset-studio"
import { ensureSeededWorkspace, getWorkspaceView } from "@/lib/store"

export default async function AssetsPage({
  searchParams,
}: {
  searchParams?: Promise<{ book?: string }>
}) {
  ensureSeededWorkspace()
  const { book } = (await searchParams) ?? {}
  const workspace = getWorkspaceView(book)

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <section className="mb-4 rounded-[2rem] border bg-card/90 p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Assets</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">
          Character and setting sheets stay scoped to a book, but version independently.
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Pick a book, build reusable reference sheets, and publish versions without losing the working draft.
        </p>
      </section>
      <AssetStudio workspace={workspace} selectedBookId={workspace.selectedBookId} />
    </main>
  )
}
