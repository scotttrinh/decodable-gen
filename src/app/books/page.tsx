import { BookLibrary } from "@/components/book-library"
import { getWorkspace } from "@/data/workspace-bootstrap"

export default async function BooksPage() {
  const ws = getWorkspace()
  ws.ensureSeeded()
  return <BookLibrary workspace={ws.view()} />
}
