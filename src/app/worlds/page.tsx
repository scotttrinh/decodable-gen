import { WorldLibrary } from "@/components/world-library"
import { getWorkspace } from "@/data/workspace-bootstrap"

export default async function WorldsPage() {
  const workspace = getWorkspace()
  workspace.ensureSeeded()
  return <WorldLibrary workspace={workspace.view()} />
}
