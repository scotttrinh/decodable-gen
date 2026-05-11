import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"

import { Separator } from "@/components/ui/separator"
import { getWorkspace } from "@/data/workspace-bootstrap"
import { getPageIllustrationDataUri } from "@/modules/book/illustration"
import {
  getPageIllustrationAltText,
  resolvePageIllustration,
} from "@/modules/book/illustration-selection"

export default async function BookReaderPage({
  params,
}: {
  params: Promise<{ bookId: string }>
}) {
  const { bookId } = await params
  const workspace = getWorkspace()
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) notFound()

  const pages = [...snapshot.pages].sort((a, b) => a.order - b.order)
  const illustrations = workspace.snapshot().illustrations

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8">
      <div className="rounded-3xl border bg-card p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Web Export</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{snapshot.book.title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{snapshot.book.summary}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/worlds/${snapshot.book.worldId}`}
            className="inline-flex h-8 items-center rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Open World
          </Link>
          <Link
            href={`/books/${snapshot.book.id}`}
            className="inline-flex h-8 items-center rounded-xl border border-transparent bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Edit Book
          </Link>
        </div>
        <Separator className="my-6" />
        <div className="grid gap-4">
          {pages.map((page) => {
            const illustration = resolvePageIllustration(page, illustrations)
            const src = getPageIllustrationDataUri(illustration)
            const alt = getPageIllustrationAltText(page, illustration)

            return (
              <article key={page.id} className="rounded-2xl border bg-background p-4 shadow-sm">
                <div className="overflow-hidden rounded-xl border bg-muted/20">
                  {src ? (
                    <div className="relative h-72 w-full">
                      <Image src={src} alt={alt} fill unoptimized sizes="100vw" className="object-cover" />
                    </div>
                  ) : (
                    <div className="grid h-72 place-items-center p-8 text-center text-sm text-muted-foreground">
                      No illustration available for this page yet.
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xl font-semibold leading-tight">{page.title}</h2>
                  <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Page {page.order}
                  </span>
                </div>
                <p className="mt-3 text-base leading-8 text-foreground/90">{page.text}</p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span>{page.phonics.length > 0 ? page.phonics.join(", ") : "No phonics focus"}</span>
                  <span>•</span>
                  <span>
                    {page.vocabulary.length > 0 ? page.vocabulary.join(", ") : "No vocabulary focus"}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </main>
  )
}
