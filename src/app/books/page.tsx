import { BookLibrary } from "@/components/book-library"
import { ensureSeededWorkspace, getWorkspaceView } from "@/lib/store"

export default async function BooksPage() {
  ensureSeededWorkspace()
  const workspace = getWorkspaceView()

  return <BookLibrary workspace={workspace} />
}
