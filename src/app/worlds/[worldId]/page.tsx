import { notFound } from "next/navigation"

import { WorldHome } from "@/components/world-home"
import { getWorkspace } from "@/data/workspace-bootstrap"

export default async function WorldPage({
  params,
}: {
  params: Promise<{ worldId: string }>
}) {
  const ws = getWorkspace()
  ws.ensureSeeded()
  const { worldId } = await params
  const view = ws.view()
  if (!view.worlds.some((world) => world.id === worldId)) notFound()

  return <WorldHome key={worldId} workspace={view} worldId={worldId} />
}
