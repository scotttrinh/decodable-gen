"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { BookTextIcon, Layers3Icon, PlusIcon, SparklesIcon } from "lucide-react"
import { toast } from "sonner"

import { createWorldAction } from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { BookWorkspaceView as BookWorkspace } from "@/modules/workspace/types"

type WorldLibraryProps = {
  workspace: BookWorkspace
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value))
}

export function WorldLibrary({ workspace }: WorldLibraryProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const sortedWorlds = React.useMemo(
    () => [...workspace.worlds].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [workspace.worlds],
  )

  const createWorld = () => {
    startTransition(async () => {
      const world = await createWorldAction({})
      toast.success("World created")
      router.push(`/worlds/${world.id}`)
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
              Worlds
            </div>
            <div className="max-w-3xl space-y-3">
              <h1 className="text-4xl font-semibold tracking-tight text-balance">
                Build shared canon in one place, then reuse it across books.
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
                Start from the world hub when you want characters, settings, and reference sheets to stay consistent
                across every story.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button className="rounded-xl" onClick={createWorld} disabled={isPending}>
                <PlusIcon className="size-4" aria-hidden="true" />
                New World
              </Button>
              <Link
                href="/books"
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <BookTextIcon className="size-4" aria-hidden="true" />
                Books
              </Link>
            </div>
          </div>

          <div className="grid gap-3 rounded-3xl border bg-background/70 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Worlds</p>
              <Layers3Icon className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="text-3xl font-semibold">{workspace.worlds.length}</p>
            <p className="text-sm text-muted-foreground">
              {workspace.books.length} books
              {" · "}
              {workspace.characters.length} characters
              {" · "}
              {workspace.settings.length} settings
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        {sortedWorlds.map((world) => {
          const books = workspace.books.filter((book) => book.worldId === world.id)
          const characters = workspace.characters.filter((character) => character.worldId === world.id)
          const settings = workspace.settings.filter((setting) => setting.worldId === world.id)
          const pages = workspace.pages.filter((page) => page.worldId === world.id)
          const imageGenerations = workspace.imageGenerations.filter((generation) => generation.worldId === world.id)

          return (
            <article key={world.id} className="rounded-3xl border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="rounded-md">
                      {books.length} books
                    </Badge>
                    <Badge variant="outline" className="rounded-md">
                      {imageGenerations.length} images
                    </Badge>
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight">{world.name}</h2>
                  <p className="text-sm text-muted-foreground">{world.tagline || world.description || "World"}</p>
                  <p className="text-sm text-muted-foreground">
                    {characters.length} characters, {settings.length} settings, {pages.length} pages
                  </p>
                </div>
                <div className="rounded-2xl border bg-background px-3 py-2 text-right text-sm">
                  <p className="font-medium">Updated</p>
                  <p className="text-muted-foreground">{formatDate(world.updatedAt)}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/worlds/${world.id}`}
                  className="inline-flex h-8 items-center gap-2 rounded-xl border border-transparent bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Open World
                </Link>
                <Link
                  href={`/worlds/${world.id}/assets`}
                  className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Reference Sheets
                </Link>
              </div>
            </article>
          )
        })}
      </section>
    </main>
  )
}
