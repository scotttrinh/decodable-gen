import { notFound } from "next/navigation"

import { Separator } from "@/components/ui/separator"
import { getBookSnapshot } from "@/lib/store"

export default async function BookReaderPage({
  params,
}: {
  params: { bookId: string }
}) {
  const { bookId } = params
  const snapshot = getBookSnapshot(bookId)
  if (!snapshot) notFound()

  const pages = [...snapshot.pages].sort((a, b) => a.order - b.order)

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8">
      <div className="rounded-3xl border bg-card p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Web Export</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{snapshot.book.title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{snapshot.book.summary}</p>
        <Separator className="my-6" />
        <div className="grid gap-4 md:grid-cols-2">
          {pages.map((page) => (
            <article key={page.id} className="rounded-2xl border p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{page.title}</h2>
                <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Page {page.order}</span>
              </div>
              <p className="mt-3 text-sm leading-7 text-foreground/90">{page.text}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span>{page.phonics.join(", ")}</span>
                <span>•</span>
                <span>{page.vocabulary.join(", ")}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  )
}
