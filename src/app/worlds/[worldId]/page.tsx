import { notFound } from "next/navigation"

import { WorldHome } from "@/components/world-home"
import { ensureSeededWorkspace, getWorkspaceView } from "@/lib/store"

export default async function WorldPage({
  params,
}: {
  params: Promise<{ worldId: string }>
}) {
  ensureSeededWorkspace()
  const { worldId } = await params
  const workspace = getWorkspaceView()
  if (!workspace.worlds.some((world) => world.id === worldId)) notFound()

  return <WorldHome key={worldId} workspace={workspace} worldId={worldId} />
}
