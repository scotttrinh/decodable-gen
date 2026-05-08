import { NewBookWizard } from "@/components/new-book-wizard"
import { getWorkspace } from "@/data/workspace-bootstrap"

export default async function NewBookPage({
  searchParams,
}: {
  searchParams: Promise<{ worldId?: string }>
}) {
  const ws = getWorkspace()
  ws.ensureSeeded()
  const view = ws.view()
  const { worldId } = await searchParams
  const initialWorldId =
    worldId && view.worlds.some((world) => world.id === worldId) ? worldId : undefined
  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
      <NewBookWizard
        worlds={view.worlds}
        characters={view.characters}
        settings={view.settings}
        initialWorldId={initialWorldId}
      />
    </main>
  )
}
