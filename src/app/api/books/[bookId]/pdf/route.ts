import { getWorkspace } from "@/data/workspace-bootstrap"
import { renderBookPdfBuffer } from "@/lib/pdf"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ bookId: string }> },
) {
  const { bookId } = await params
  const snapshot = getWorkspace().bookSnapshot(bookId)
  if (!snapshot) {
    return new Response("Not Found", { status: 404 })
  }

  const buffer = await renderBookPdfBuffer(snapshot)

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${snapshot.book.slug}.pdf"`,
      "Cache-Control": "no-store",
    },
  })
}
