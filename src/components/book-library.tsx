"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { BookTextIcon, Layers3Icon, PlusIcon, SparklesIcon } from "lucide-react"
import { toast } from "sonner"

import { createBookAction } from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { BookWorkspace } from "@/lib/book-types"

type BookLibraryProps = {
  workspace: BookWorkspace
}

export function BookLibrary({ workspace }: BookLibraryProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const createBook = () => {
    startTransition(async () => {
      const book = await createBookAction({})
      toast.success("Book created")
      router.push(`/books/${book.id}`)
      router.refresh()
    })
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-[2rem] border bg-card/90 shadow-sm">
        <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:p-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
              <SparklesIcon className="size-3.5" aria-hidden="true" />
              Books
            </div>
            <div className="max-w-3xl space-y-3">
              <h1 className="text-4xl font-semibold tracking-tight text-balance">
                Create, publish, and revise decodable books from one working draft.
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
                Use the book workspace for story structure, page editing, and release versions. Published books stay
                traceable while new edits remain in the draft copy.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button className="rounded-xl" onClick={createBook} disabled={isPending}>
                <PlusIcon className="size-4" aria-hidden="true" />
                New Book
              </Button>
              <Link
                href="/assets"
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Layers3Icon className="size-4" aria-hidden="true" />
                Open Assets
              </Link>
            </div>
          </div>

          <div className="grid gap-3 rounded-3xl border bg-background/70 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Books</p>
              <BookTextIcon className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="text-3xl font-semibold">{workspace.books.length}</p>
            <p className="text-sm text-muted-foreground">
              {workspace.books.filter((book) => book.status === "published").length} published
              {" · "}
              {workspace.books.filter((book) => book.status !== "published").length} draft
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        {workspace.books.map((book) => (
          <article key={book.id} className="rounded-3xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={book.status === "published" ? "default" : "secondary"} className="rounded-md capitalize">
                    {book.status}
                  </Badge>
                  <Badge variant="outline" className="rounded-md">
                    {book.readingLevel}
                  </Badge>
                </div>
                <h2 className="text-2xl font-semibold tracking-tight">{book.title}</h2>
                <p className="text-sm text-muted-foreground">{book.subtitle}</p>
                <p className="text-sm text-muted-foreground">{book.summary}</p>
              </div>
              <div className="rounded-2xl border bg-background px-3 py-2 text-right text-sm">
                <p className="font-medium">{book.targetPageCount} pages</p>
                <p className="text-muted-foreground">Updated {new Date(book.updatedAt).toLocaleDateString()}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/books/${book.id}`}
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-transparent bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Edit Book
              </Link>
              <Link
                href={`/assets?book=${book.id}`}
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Assets
              </Link>
            </div>
          </article>
        ))}
      </section>
    </main>
  )
}
