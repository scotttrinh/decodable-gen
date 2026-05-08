import { WorldLibrary } from "@/components/world-library"
import { ensureSeededWorkspace, getWorkspaceView } from "@/lib/store"

export default async function WorldsPage() {
  ensureSeededWorkspace()
  const workspace = getWorkspaceView()

  return <WorldLibrary workspace={workspace} />
}
