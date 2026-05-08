import { BookStudio } from "@/components/book-studio"
import { ensureSeededWorkspace, getWorkspaceView } from "@/lib/store"

export default async function Home({
  searchParams,
}: {
  searchParams?: { book?: string }
}) {
  ensureSeededWorkspace()
  const params = searchParams ?? {}
  const workspace = getWorkspaceView(params.book)

  return (
    <main className="min-h-screen px-4 py-4 sm:px-6 lg:px-8">
      <a
        href="#studio"
        className="sr-only rounded-md bg-background px-3 py-2 text-sm focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <section className="mb-4 rounded-3xl border bg-card/90 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
              Decodable Gen CMS
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-balance">
              Edit the book, keep the assets reusable, and export web or PDF from the same model.
            </h1>
            <p className="text-sm text-muted-foreground">
              The workspace uses server-side JSONL storage, versioned drafts, and booklet-ready PDF imposition.
            </p>
          </div>
          <div className="rounded-2xl border bg-background p-3 text-sm">
            <p className="font-medium">Selected Book</p>
            <p className="text-muted-foreground">{workspace.selectedBook?.title}</p>
          </div>
        </div>
      </section>
      <section id="studio">
        <BookStudio workspace={workspace} selectedBookId={workspace.selectedBookId} />
      </section>
    </main>
  )
}
