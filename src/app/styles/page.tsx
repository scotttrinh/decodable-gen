import { StyleLibrary } from "@/components/style-library"
import { getWorkspace } from "@/data/workspace-bootstrap"

export default async function StylesPage() {
  const workspace = getWorkspace()
  workspace.ensureSeeded()
  return <StyleLibrary workspace={workspace.snapshot()} />
}
