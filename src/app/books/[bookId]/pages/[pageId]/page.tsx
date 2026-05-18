import { notFound } from "next/navigation"

import { Badge } from "@/components/ui/badge"
import { PageStudio } from "@/components/page-studio"
import { getWorkspace } from "@/data/workspace-bootstrap"

export default async function PageStudioPage({
  params,
}: {
  params: Promise<{ bookId: string; pageId: string }>
}) {
  const ws = getWorkspace()
  ws.ensureSeeded()
  const { bookId, pageId } = await params
  const workspace = ws.view(bookId)
  const snapshot = ws.bookSnapshot(bookId)
  if (!workspace.selectedBook || !snapshot) notFound()
  const page = snapshot.pages.find((p) => p.id === pageId)
  if (!page) notFound()

  return (
    <main className="mx-auto min-h-screen w-full max-w-[96rem] px-4 py-4 sm:px-6 lg:px-8">
      <section className="mb-4 rounded-[2rem] border bg-card/90 p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Page Studio</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">
          {workspace.selectedBook.title} — Page {page.order}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Edit page text, generate an illustration, and assign world assets.
        </p>
        {snapshot?.decodability ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge
              variant={snapshot.decodability.summary.status === "pass" ? "secondary" : "destructive"}
              className="rounded-md"
            >
              {snapshot.decodability.summary.label}
            </Badge>
            <p className="text-sm text-muted-foreground">{snapshot.decodability.summary.details}</p>
          </div>
        ) : null}
      </section>
      <PageStudio
        key={page.id}
        workspace={workspace}
        page={page}
        decodability={snapshot.decodability.pages.find((report) => report.pageId === page.id)}
      />
    </main>
  )
}
