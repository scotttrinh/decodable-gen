"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  BookTextIcon,
  ChevronRightIcon,
  FileTextIcon,
  Layers3Icon,
  PlusIcon,
  SaveIcon,
  SparklesIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  createCharacterAction,
  createSettingAction,
  saveWorldAction,
} from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { BookWorkspaceView as BookWorkspace } from "@/modules/workspace/types"
import type { World } from "@/modules/world/types"

type WorldHomeProps = {
  workspace: BookWorkspace
  worldId: string
}

type WorldFormState = {
  name: string
  description: string
  tagline: string
  genre: string
  audience: string
  styleGuide: string
  canonNotes: string
  coverImageUrl: string
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value))
}

function makeEmptyForm(world?: World): WorldFormState {
  return {
    name: world?.name ?? "",
    description: world?.description ?? "",
    tagline: world?.tagline ?? "",
    genre: world?.genre ?? "",
    audience: world?.audience ?? "",
    styleGuide: world?.styleGuide ?? "",
    canonNotes: world?.canonNotes ?? "",
    coverImageUrl: world?.coverImageUrl ?? "",
  }
}

export function WorldHome({ workspace, worldId }: WorldHomeProps) {
  const router = useRouter()
  const world = workspace.worlds.find((entry) => entry.id === worldId)
  const [isPending, startTransition] = React.useTransition()
  const [formState, setFormState] = React.useState(() => makeEmptyForm(world))

  const books = workspace.books.filter((book) => book.worldId === world?.id)
  const characters = workspace.characters.filter((character) => character.worldId === world?.id)
  const settings = workspace.settings.filter((setting) => setting.worldId === world?.id)
  const pages = workspace.pages.filter((page) => page.worldId === world?.id)
  const imageGenerations = workspace.imageGenerations.filter((generation) => generation.worldId === world?.id)
  const referenceSheets = [...imageGenerations]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6)

  const recentItems = [
    ...books.map((entry) => ({
      id: entry.id,
      label: entry.title,
      kind: "Book",
      sortTimestamp: entry.updatedAt,
      href: `/books/${entry.id}`,
    })),
    ...characters.map((entry) => ({
      id: entry.id,
      label: entry.name,
      kind: "Character",
      sortTimestamp: entry.updatedAt,
      href: `/worlds/${world?.id}/assets`,
    })),
    ...settings.map((entry) => ({
      id: entry.id,
      label: entry.name,
      kind: "Setting",
      sortTimestamp: entry.updatedAt,
      href: `/worlds/${world?.id}/assets`,
    })),
    ...imageGenerations.map((entry) => ({
      id: entry.id,
      label: `${entry.subjectKind} image`,
      kind: `${entry.subjectKind} generation`,
      sortTimestamp: entry.createdAt,
      href: `/worlds/${world?.id}/assets`,
    })),
  ]
    .sort((a, b) => b.sortTimestamp.localeCompare(a.sortTimestamp))
    .slice(0, 6)

  if (!world) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <section className="rounded-[2rem] border bg-card p-6 shadow-sm">
          <p className="text-sm text-muted-foreground">World not found.</p>
        </section>
      </main>
    )
  }

  const submitWorld = () => {
    startTransition(async () => {
      await saveWorldAction({
        worldId: world.id,
        ...formState,
      })
      toast.success("World saved")
      router.refresh()
    })
  }

  const createCharacter = () => {
    startTransition(async () => {
      await createCharacterAction({ worldId: world.id })
      toast.success("Character created")
      router.refresh()
    })
  }

  const createSetting = () => {
    startTransition(async () => {
      await createSettingAction({ worldId: world.id })
      toast.success("Setting created")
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
              World Home
            </div>
            <div className="max-w-3xl space-y-3">
              <h1 className="break-words text-4xl font-semibold tracking-tight text-balance">{world.name}</h1>
              <p className="max-w-2xl break-words text-sm text-muted-foreground sm:text-base">
                {world.tagline || world.description || "Define the shared canon for this world, then reuse it across books."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/books/new?worldId=${world.id}`}
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-transparent bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <PlusIcon className="size-4" aria-hidden="true" />
                New Book
              </Link>
              <Button variant="outline" className="rounded-xl" onClick={createCharacter} disabled={isPending || books.length === 0}>
                <PlusIcon className="size-4" aria-hidden="true" />
                New Character
              </Button>
              <Button variant="outline" className="rounded-xl" onClick={createSetting} disabled={isPending || books.length === 0}>
                <PlusIcon className="size-4" aria-hidden="true" />
                New Setting
              </Button>
              <Link
                href={`/worlds/${world.id}/assets`}
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Layers3Icon className="size-4" aria-hidden="true" />
                Reference Sheets
              </Link>
            </div>
          </div>

          <div className="grid gap-3 rounded-3xl border bg-background/70 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Updated</p>
              <FileTextIcon className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="text-3xl font-semibold">{formatDate(world.updatedAt)}</p>
              <p className="text-sm text-muted-foreground">
                {books.length} books
                {" · "}
                {characters.length} characters
                {" · "}
                {settings.length} settings
                {" · "}
                {imageGenerations.length} image generations
              </p>
            {books.length === 0 ? (
              <p className="text-xs text-muted-foreground">Create a book first to add reusable characters and settings.</p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <BookTextIcon className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-semibold">World Details</h2>
            </div>
            <div className="grid gap-3">
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <span className="font-medium">Name</span>
                <Input
                  name="name"
                  value={formState.name}
                  onChange={(event) => setFormState((state) => ({ ...state, name: event.target.value }))}
                  autoComplete="off"
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <span className="font-medium">Description</span>
                <Textarea
                  name="description"
                  rows={4}
                  value={formState.description}
                  onChange={(event) => setFormState((state) => ({ ...state, description: event.target.value }))}
                />
              </label>
              <div className="grid gap-3 lg:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Tagline</span>
                  <Input
                    name="tagline"
                    value={formState.tagline}
                    onChange={(event) => setFormState((state) => ({ ...state, tagline: event.target.value }))}
                    autoComplete="off"
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Genre</span>
                  <Input
                    name="genre"
                    value={formState.genre}
                    onChange={(event) => setFormState((state) => ({ ...state, genre: event.target.value }))}
                    autoComplete="off"
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Audience</span>
                  <Input
                    name="audience"
                    value={formState.audience}
                    onChange={(event) => setFormState((state) => ({ ...state, audience: event.target.value }))}
                    autoComplete="off"
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Cover Image URL</span>
                  <Input
                    name="coverImageUrl"
                    type="url"
                    value={formState.coverImageUrl}
                    onChange={(event) => setFormState((state) => ({ ...state, coverImageUrl: event.target.value }))}
                    autoComplete="off"
                  />
                </label>
              </div>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Style Guide</span>
                  <Select
                    value=""
                    onValueChange={(value) => {
                      setFormState((state) => ({ ...state, styleGuide: value ?? "" }))
                    }}
                  >
                    <SelectTrigger className="h-8 w-fit border-none bg-transparent p-0 text-xs font-normal text-muted-foreground hover:text-foreground focus:ring-0">
                      <SelectValue placeholder="Preset Styles" />
                    </SelectTrigger>
                    <SelectContent>
                      {workspace.styles.map((style) => (
                        <SelectItem key={style.id} value={style.promptSnippet}>
                          {style.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Textarea
                  name="styleGuide"
                  rows={3}
                  value={formState.styleGuide}
                  onChange={(event) => setFormState((state) => ({ ...state, styleGuide: event.target.value }))}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <span className="font-medium">Canon Notes</span>
                <Textarea
                  name="canonNotes"
                  rows={4}
                  value={formState.canonNotes}
                  onChange={(event) => setFormState((state) => ({ ...state, canonNotes: event.target.value }))}
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <Button className="rounded-xl" onClick={submitWorld} disabled={isPending}>
                <SaveIcon className="size-4" aria-hidden="true" />
                Save World
              </Button>
            </div>
          </section>

          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Layers3Icon className="size-4 text-primary" aria-hidden="true" />
                <h2 className="font-semibold">Reference Sheets</h2>
              </div>
              <Badge variant="outline" className="rounded-md">
                {referenceSheets.length}
              </Badge>
            </div>
            <div className="space-y-3">
              {referenceSheets.length ? (
                referenceSheets.map((sheet) => (
                  <Link
                    key={sheet.id}
                    href={`/worlds/${world.id}/assets`}
                    className="flex items-start justify-between gap-3 rounded-2xl border p-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-medium">{sheet.subjectKind} image</p>
                      <p className="break-words text-sm text-muted-foreground">{sheet.model}</p>
                    </div>
                    <Badge variant="secondary" className="rounded-md capitalize">
                      {sheet.source}
                    </Badge>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No reference sheets yet.</p>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <SparklesIcon className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-semibold">Quick Counts</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border bg-background p-3">
                <p className="text-sm text-muted-foreground">Books</p>
                <p className="text-2xl font-semibold">{books.length}</p>
              </div>
              <div className="rounded-2xl border bg-background p-3">
                <p className="text-sm text-muted-foreground">Characters</p>
                <p className="text-2xl font-semibold">{characters.length}</p>
              </div>
              <div className="rounded-2xl border bg-background p-3">
                <p className="text-sm text-muted-foreground">Settings</p>
                <p className="text-2xl font-semibold">{settings.length}</p>
              </div>
              <div className="rounded-2xl border bg-background p-3">
                <p className="text-sm text-muted-foreground">Pages</p>
                <p className="text-2xl font-semibold">{pages.length}</p>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BookTextIcon className="size-4 text-primary" aria-hidden="true" />
                <h2 className="font-semibold">Books</h2>
              </div>
              <Badge variant="outline" className="rounded-md">
                {books.length}
              </Badge>
            </div>
            <div className="space-y-3">
              {books.length ? (
                books.map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.id}`}
                    className="flex items-start justify-between gap-3 rounded-2xl border p-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-medium">{book.title}</p>
                      <p className="line-clamp-2 break-words text-sm text-muted-foreground">{book.subtitle}</p>
                    </div>
                    <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No books in this world yet.</p>
              )}
            </div>
          </section>

          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileTextIcon className="size-4 text-primary" aria-hidden="true" />
                <h2 className="font-semibold">Recent Activity</h2>
              </div>
              <Badge variant="outline" className="rounded-md">
                {recentItems.length}
              </Badge>
            </div>
            <div className="space-y-3">
              {recentItems.length ? (
                recentItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-start justify-between gap-3 rounded-2xl border p-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-medium">{item.label}</p>
                      <p className="break-words text-sm text-muted-foreground">{item.kind}</p>
                    </div>
                    <p className="shrink-0 text-xs text-muted-foreground">{formatDate(item.sortTimestamp)}</p>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No activity yet.</p>
              )}
            </div>
          </section>
        </div>
      </section>
    </main>
  )
}
