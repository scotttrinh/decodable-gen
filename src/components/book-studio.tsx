"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  ArrowRightIcon,
  BookTextIcon,
  CheckIcon,
  ChevronDownIcon,
  FileTextIcon,
  GaugeIcon,
  ImageIcon,
  Layers3Icon,
  ListOrderedIcon,
  PencilIcon,
  PlusIcon,
  RefreshCcwIcon,
  SaveIcon,
  ScrollTextIcon,
  Settings2Icon,
  SquareLibraryIcon,
  SparklesIcon,
} from "lucide-react"

import { createVersionAction, generateStepAction, lockVersionAction, restoreVersionAction, saveBookDraftAction } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { createBookStudioDraftPanelKey, createBookStudioFormState } from "@/components/book-studio-state"
import { DecodabilitySummaryPanel } from "@/components/decodability-ui"
import type { Book, Draft, Version } from "@/modules/book/types"
import type { DecodabilityReport } from "@/modules/decodability/types"
import type { BookWorkspaceView as BookWorkspace } from "@/modules/workspace/types"
import type { GenerationStep } from "@/modules/generation/types"
import { getReadingOrderPages } from "@/lib/booklet"

type BookStudioProps = {
  workspace: BookWorkspace
  selectedBookId: string
  decodability?: DecodabilityReport
}
type BookGenerationStep = GenerationStep

function activeVersions(versions: Version[], bookId: string) {
  return versions.filter((version) => version.bookId === bookId)
}

type BookStudioDraftPanelProps = {
  selectedBook: Book
  selectedDraft?: Draft
  decodability?: DecodabilityReport
}

function BookStudioDraftPanel({ selectedBook, selectedDraft, decodability }: BookStudioDraftPanelProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()
  const [formState, setFormState] = React.useState(() => createBookStudioFormState(selectedBook, selectedDraft))

  const submitDraft = () => {
    startTransition(async () => {
      await saveBookDraftAction({
        bookId: selectedBook.id,
        ...formState,
      })
      toast.success("Draft saved")
      router.refresh()
    })
  }

  return (
    <TabsContent value="overview" className="space-y-4">
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PencilIcon className="size-4 text-primary" aria-hidden="true" />
              <h3 className="font-semibold">Book Spec</h3>
            </div>
            <Button variant="outline" size="sm" className="rounded-xl" onClick={submitDraft} disabled={isPending}>
              <SaveIcon className="size-4" aria-hidden="true" />
              Save Draft
            </Button>
          </div>
          <div className="grid gap-3">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Title</span>
              <Input
                name="title"
                value={formState.title}
                onChange={(event) => setFormState((state) => ({ ...state, title: event.target.value }))}
                autoComplete="off"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Subtitle</span>
              <Input
                name="subtitle"
                value={formState.subtitle}
                onChange={(event) => setFormState((state) => ({ ...state, subtitle: event.target.value }))}
                autoComplete="off"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Summary</span>
              <Textarea
                name="summary"
                value={formState.summary}
                onChange={(event) => setFormState((state) => ({ ...state, summary: event.target.value }))}
                rows={4}
              />
            </label>
          </div>
        </div>
        <div className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <BookTextIcon className="size-4 text-primary" aria-hidden="true" />
            <h3 className="font-semibold">Reading Constraints</h3>
          </div>
          <div className="grid gap-3">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Reading Level</span>
              <Select
                value={formState.readingLevel}
                onValueChange={(value) => setFormState((state) => ({ ...state, readingLevel: value as typeof formState.readingLevel }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pre-reader">Pre-reader</SelectItem>
                  <SelectItem value="level-1">Level 1</SelectItem>
                  <SelectItem value="level-2">Level 2</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Phonics Focus</span>
              <Textarea
                name="phonics"
                value={formState.phonicsFocus}
                onChange={(event) => setFormState((state) => ({ ...state, phonicsFocus: event.target.value }))}
                rows={3}
                placeholder="l, n, m…"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Vocabulary Focus</span>
              <Textarea
                name="vocabulary"
                value={formState.vocabularyFocus}
                onChange={(event) => setFormState((state) => ({ ...state, vocabularyFocus: event.target.value }))}
                rows={3}
                placeholder="glow, share, kind…"
              />
            </label>
          </div>
        </div>
      </section>
      <section className="rounded-3xl border bg-card p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <CheckIcon className="size-4 text-emerald-600" aria-hidden="true" />
          <h3 className="font-semibold">Draft Notes</h3>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Outline</span>
            <Textarea
              name="outline"
              value={formState.outline}
              onChange={(event) => setFormState((state) => ({ ...state, outline: event.target.value }))}
              rows={5}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Illustration Notes</span>
            <Textarea
              name="illustrationNotes"
              value={formState.illustrationNotes}
              onChange={(event) => setFormState((state) => ({ ...state, illustrationNotes: event.target.value }))}
              rows={5}
            />
          </label>
        </div>
        <label className="mt-3 block space-y-1 text-sm">
          <span className="font-medium">Editor Notes</span>
          <Textarea
            name="notes"
            value={formState.notes}
            onChange={(event) => setFormState((state) => ({ ...state, notes: event.target.value }))}
            rows={3}
          />
        </label>
      </section>
      {decodability ? <DecodabilitySummaryPanel report={decodability} /> : null}
    </TabsContent>
  )
}

const generationButtons: Array<{ step: BookGenerationStep; label: string }> = [
  { step: "spec", label: "Book Spec" },
  { step: "outline", label: "Outline" },
  { step: "characters", label: "Characters" },
  { step: "settings", label: "Settings" },
  { step: "pages", label: "Pages" },
  { step: "illustrations", label: "Illustration Prompts" },
]

type GeneratedAssetMapping = {
  action?: string
  name?: string
  persistedId?: string
}

function generationToastMessage(
  step: BookGenerationStep,
  label: string,
  result: Awaited<ReturnType<typeof generateStepAction>>,
) {
  const output = result.job.output
  if (step === "characters" && output && typeof output === "object" && "characters" in output) {
    const characters = (output as { characters?: GeneratedAssetMapping[] }).characters ?? []
    const created = characters.filter((character) => character.action === "created").length
    const updated = characters.filter((character) => character.action === "updated").length
    return `Saved ${characters.length} world character${characters.length === 1 ? "" : "s"} (${created} created, ${updated} updated)`
  }
  if (step === "settings" && output && typeof output === "object" && "settings" in output) {
    const settings = (output as { settings?: GeneratedAssetMapping[] }).settings ?? []
    const created = settings.filter((setting) => setting.action === "created").length
    const updated = settings.filter((setting) => setting.action === "updated").length
    return `Saved ${settings.length} world setting${settings.length === 1 ? "" : "s"} (${created} created, ${updated} updated)`
  }
  if (step === "illustrations") return "Planned editable illustration prompts"
  return `Generated ${label.toLowerCase()}`
}

export function BookStudio({ workspace, selectedBookId, decodability }: BookStudioProps) {
  const router = useRouter()
  const selectedBook = workspace.books.find((book) => book.id === selectedBookId) ?? workspace.selectedBook
  const selectedDraft = workspace.drafts.find((draft) => draft.id === selectedBook?.activeDraftId)
  const selectedWorld =
    selectedBook
      ? workspace.worlds.find((world) => world.id === selectedBook.worldId) ?? workspace.selectedWorld
      : workspace.selectedWorld
  const selectedPages = selectedBook
    ? getReadingOrderPages(workspace.pages.filter((page) => page.bookId === selectedBook.id))
    : []
  const selectedCharacters = selectedWorld
    ? workspace.characters.filter((character) => character.worldId === selectedWorld.id)
    : []
  const selectedSettings = selectedWorld
    ? workspace.settings.filter((setting) => setting.worldId === selectedWorld.id)
    : []
  const selectedVersions = selectedBook ? activeVersions(workspace.versions, selectedBook.id) : []
  const selectedJobs = selectedBook
    ? workspace.generationJobs.filter((job) => job.bookId === selectedBook.id).slice(-6).reverse()
    : []

  const [isPending, startTransition] = React.useTransition()
  const [versionLabel, setVersionLabel] = React.useState("Release candidate")

  if (!selectedBook) {
    return (
      <div className="grid min-h-[60vh] place-items-center rounded-3xl border bg-card p-10 text-center shadow-sm">
        <div className="max-w-md space-y-3">
          <h2 className="text-xl font-semibold">No Book Selected</h2>
          <p className="text-sm text-muted-foreground">
            Create or seed a book to start editing the reading plan and reusable assets.
          </p>
        </div>
      </div>
    )
  }

  const generate = (step: BookGenerationStep) => {
    startTransition(async () => {
      const result = await generateStepAction({ bookId: selectedBook.id, step })
      const label = generationButtons.find((entry) => entry.step === step)?.label ?? step
      toast.success(generationToastMessage(step, label, result))
      router.refresh()
    })
  }

  const createVersion = () => {
    startTransition(async () => {
      await createVersionAction({ bookId: selectedBook.id, label: versionLabel })
      toast.success("Version created")
      router.refresh()
    })
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[18rem_minmax(0,1fr)_20rem]">
      <aside className="space-y-4">
        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Book Shelf</p>
              <h1 className="text-lg font-semibold">{workspace.books.length} Books</h1>
            </div>
            <SquareLibraryIcon className="size-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <Separator className="my-4" />
          <div className="space-y-2">
            {workspace.books.map((book) => (
              <Link
                key={book.id}
                href={`/books/${book.id}`}
                className={`block rounded-2xl border px-3 py-2 text-left transition-colors hover:bg-muted/60 ${
                  book.id === selectedBook.id ? "border-primary bg-primary/5" : "border-border"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{book.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{book.subtitle}</p>
                  </div>
                  <Badge variant={book.status === "published" ? "default" : "secondary"} className="rounded-md">
                    {book.status}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Generation</h2>
            <SparklesIcon className="size-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {generationButtons.map(({ step, label }) => (
              <Button key={step} variant="outline" size="sm" className="justify-start rounded-xl" onClick={() => generate(step)} disabled={isPending}>
                <RefreshCcwIcon className="size-4" aria-hidden="true" />
                {label}
              </Button>
            ))}
          </div>
        </section>
      </aside>

      <main className="space-y-4">
        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
	            <div className="space-y-2">
	              <div className="flex items-center gap-2">
	                <Badge className="rounded-md">{selectedBook.readingLevel}</Badge>
	                <Badge variant="outline" className="rounded-md">{selectedBook.targetPageCount} pages</Badge>
	                {selectedWorld ? (
	                  <Link href={`/worlds/${selectedWorld.id}`} className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
	                    <Badge variant="outline" className="rounded-md">{selectedWorld.name}</Badge>
	                  </Link>
	                ) : (
	                  <Badge variant="outline" className="rounded-md">World</Badge>
	                )}
	              </div>
              <h2 className="text-2xl font-semibold tracking-tight">{selectedBook.title}</h2>
              <p className="max-w-3xl text-sm text-muted-foreground">{selectedBook.summary}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/books/${selectedBook.id}/reader`}
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-transparent bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <BookTextIcon className="size-4" aria-hidden="true" />
                Open Reader
              </Link>
              <Sheet>
                <SheetTrigger className="inline-flex h-8 items-center gap-2 rounded-xl border border-transparent bg-secondary px-3 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <Settings2Icon className="size-4" aria-hidden="true" />
                  Export
                </SheetTrigger>
                <SheetContent className="w-[32rem] max-w-[calc(100vw-1rem)]">
                  <SheetHeader>
                    <SheetTitle>Export Settings</SheetTitle>
                    <SheetDescription>Share the same canonical book model across web and PDF exports.</SheetDescription>
                  </SheetHeader>
                  <div className="mt-6 space-y-4">
                    <div className="rounded-2xl border p-4">
                      <p className="text-sm font-medium">Web Export</p>
                      <p className="text-sm text-muted-foreground">Render the book with the normal reading route.</p>
                      <Link
                        href={`/books/${selectedBook.id}/reader`}
                        className="mt-3 inline-flex h-8 items-center rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        Open Web View
                      </Link>
                    </div>
                    <div className="rounded-2xl border p-4">
                      <p className="text-sm font-medium">PDF Export</p>
                      <p className="text-sm text-muted-foreground">Generate the booklet PDF with 2-up saddle-stitch imposition.</p>
                      <a
                        href={`/api/books/${selectedBook.id}/pdf`}
                        className="mt-3 inline-flex h-8 items-center rounded-xl border border-transparent bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        Download PDF
                      </a>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </section>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="w-full justify-start rounded-2xl border bg-background p-1">
            <TabsTrigger value="overview" className="rounded-xl px-3">
              <GaugeIcon className="size-4" aria-hidden="true" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="pages" className="rounded-xl px-3">
              <ListOrderedIcon className="size-4" aria-hidden="true" />
              Pages
            </TabsTrigger>
            <TabsTrigger value="assets" className="rounded-xl px-3">
              <Layers3Icon className="size-4" aria-hidden="true" />
              Assets
            </TabsTrigger>
            <TabsTrigger value="versions" className="rounded-xl px-3">
              <FileTextIcon className="size-4" aria-hidden="true" />
              Versions
            </TabsTrigger>
            <TabsTrigger value="export" className="rounded-xl px-3">
              <ScrollTextIcon className="size-4" aria-hidden="true" />
              Export
            </TabsTrigger>
          </TabsList>

          <BookStudioDraftPanel
            key={createBookStudioDraftPanelKey(selectedBook, selectedDraft)}
            selectedBook={selectedBook}
            selectedDraft={selectedDraft}
            decodability={decodability}
          />

          <TabsContent value="pages" className="space-y-4">
            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ListOrderedIcon className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">Page Plan</h3>
                </div>
                <Badge variant="outline" className="rounded-md">Reading order</Badge>
              </div>
              <div className="mt-4 overflow-hidden rounded-2xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Page</TableHead>
                      <TableHead>Text</TableHead>
                      <TableHead>Assets</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedPages.map((page) => {
                      const pageReport = decodability?.pages.find(
                        (report) => report.pageId === page.id,
                      )
                      return (
                        <TableRow key={page.id}>
                          <TableCell className="align-top">
                            <div className="font-medium">{page.title}</div>
                            <div className="text-xs text-muted-foreground">Page {page.order}</div>
                          </TableCell>
                          <TableCell className="max-w-[24rem] align-top text-sm text-muted-foreground">
                            <p className="line-clamp-3">{page.text}</p>
                            {pageReport ? (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <Badge
                                  variant={pageReport.summary.status === "pass" ? "secondary" : "destructive"}
                                  className="rounded-md"
                                >
                                  {pageReport.summary.label}
                                </Badge>
                                {pageReport.findings.length > 0 ? (
                                  <span className="text-xs text-muted-foreground">
                                    {pageReport.findings.length} flagged words
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </TableCell>
                          <TableCell className="align-top text-sm text-muted-foreground">
                            <div>{page.characterIds.length} characters</div>
                            <div>{page.settingIds.length} settings</div>
                          </TableCell>
                          <TableCell className="align-top text-right">
                            <Link
                              href={`/books/${selectedBook.id}/pages/${page.id}`}
                              className="inline-flex h-8 items-center rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                              Studio
                            </Link>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </section>
          </TabsContent>

	          <TabsContent value="assets" className="space-y-4">
	            <section className="grid gap-4 lg:grid-cols-2">
	              <div className="rounded-3xl border bg-card p-4 shadow-sm">
	                <div className="mb-3 flex items-center gap-2">
	                  <ImageIcon className="size-4 text-primary" aria-hidden="true" />
	                  <h3 className="font-semibold">World Characters</h3>
	                </div>
                <div className="space-y-3">
                  {selectedCharacters.map((character) => (
                    <div key={character.id} className="rounded-2xl border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words font-medium">{character.name}</p>
                          <p className="break-words text-xs text-muted-foreground">{character.role}</p>
                        </div>
                        <Badge variant="outline" className="rounded-md">Reuse</Badge>
                      </div>
                      <p className="mt-2 break-words text-sm text-muted-foreground">{character.description}</p>
                      <p className="mt-2 break-words text-xs text-muted-foreground">{character.visualNotes}</p>
                      {character.referenceImageUrl ? (
                        <a
                          href={character.referenceImageUrl}
                          className="mt-3 block overflow-hidden rounded-xl border bg-muted/20"
                          target="_blank"
                          rel="noreferrer"
                        >
                          <div className="relative h-28 w-full">
                            <Image
                              src={character.referenceImageUrl}
                              alt={`${character.name} reference`}
                              fill
                              unoptimized
                              sizes="100vw"
                              className="object-cover"
                            />
                          </div>
                        </a>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
	              <div className="rounded-3xl border bg-card p-4 shadow-sm">
	                <div className="mb-3 flex items-center gap-2">
	                  <Layers3Icon className="size-4 text-primary" aria-hidden="true" />
	                  <h3 className="font-semibold">World Settings</h3>
	                </div>
                <div className="space-y-3">
                  {selectedSettings.map((setting) => (
                    <div key={setting.id} className="rounded-2xl border p-3">
                      <p className="break-words font-medium">{setting.name}</p>
                      <p className="break-words text-sm text-muted-foreground">{setting.description}</p>
                      <p className="mt-2 break-words text-xs text-muted-foreground">{setting.sensoryNotes}</p>
                      {setting.referenceImageUrl ? (
                        <a
                          href={setting.referenceImageUrl}
                          className="mt-3 block overflow-hidden rounded-xl border bg-muted/20"
                          target="_blank"
                          rel="noreferrer"
                        >
                          <div className="relative h-28 w-full">
                            <Image
                              src={setting.referenceImageUrl}
                              alt={`${setting.name} reference`}
                              fill
                              unoptimized
                              sizes="100vw"
                              className="object-cover"
                            />
                          </div>
                        </a>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </TabsContent>

          <TabsContent value="versions" className="space-y-4">
            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileTextIcon className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">Version History</h3>
                </div>
                <div className="flex items-center gap-2">
                  <Input value={versionLabel} onChange={(event) => setVersionLabel(event.target.value)} className="w-56" />
                    <Button onClick={createVersion} disabled={isPending} className="rounded-xl">
                      <PlusIcon className="size-4" aria-hidden="true" />
                      Publish Draft
                    </Button>
                </div>
              </div>
              <div className="mt-4 overflow-hidden rounded-2xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Label</TableHead>
                      <TableHead>Locked</TableHead>
                      <TableHead>Source Draft</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedVersions.map((version) => (
                      <TableRow key={version.id}>
                        <TableCell className="font-medium">{version.label}</TableCell>
                        <TableCell>{version.locked ? "Yes" : "No"}</TableCell>
                        <TableCell className="text-muted-foreground">{version.sourceDraftId}</TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                              Actions
                              <ChevronDownIcon className="size-4" aria-hidden="true" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => void restoreVersionAction({ versionId: version.id }).then(() => router.refresh())}>
                                Restore Draft
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => void lockVersionAction({ versionId: version.id, locked: !version.locked }).then(() => router.refresh())}>
                                {version.locked ? "Unlock" : "Lock"} Release Candidate
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          </TabsContent>

          <TabsContent value="export" className="space-y-4">
            <section className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-3xl border bg-card p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <ArrowRightIcon className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">Web Export</h3>
                </div>
                <p className="text-sm text-muted-foreground">Open the same canonical book as a reader view at a stable URL.</p>
                <Link
                href={`/books/${selectedBook.id}/reader`}
                className="mt-3 inline-flex h-8 items-center gap-2 rounded-xl border border-transparent bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Open Reader
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="rounded-3xl border bg-card p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <ScrollTextIcon className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">PDF Export</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  The PDF route imposes the pages into booklet spreads for saddle-stitch printing.
                </p>
                <a
                  href={`/api/books/${selectedBook.id}/pdf`}
                  className="mt-3 inline-flex h-8 items-center rounded-xl border border-transparent bg-secondary px-3 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Download Booklet PDF
                </a>
              </div>
            </section>
            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <ListOrderedIcon className="size-4 text-primary" aria-hidden="true" />
                <h3 className="font-semibold">Spread Preview</h3>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {getReadingOrderPages(selectedPages).map((page) => (
                  <div key={page.id} className="rounded-2xl border p-3">
                    <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Page {page.order}</p>
                    <p className="font-medium">{page.title}</p>
                    <p className="mt-2 text-sm text-muted-foreground">{page.text}</p>
                  </div>
                ))}
              </div>
            </section>
          </TabsContent>
        </Tabs>
      </main>

      <aside className="space-y-4">
	        <section className="rounded-3xl border bg-card p-4 shadow-sm">
	          <div className="flex items-center gap-2">
	            <Settings2Icon className="size-4 text-primary" aria-hidden="true" />
	            <h3 className="font-semibold">Workspace</h3>
	          </div>
	          <div className="mt-4 space-y-3 text-sm">
	            <div className="flex items-center justify-between gap-3">
	              <span className="text-muted-foreground">World</span>
	              {selectedWorld ? (
	                <Link href={`/worlds/${selectedWorld.id}`} className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
	                  <Badge variant="outline" className="rounded-md">{selectedWorld.name}</Badge>
	                </Link>
	              ) : (
	                <Badge variant="outline" className="rounded-md">n/a</Badge>
	              )}
	            </div>
	            <div className="flex items-center justify-between gap-3">
	              <span className="text-muted-foreground">Draft</span>
	              <Badge variant="outline" className="rounded-md">{selectedDraft?.id ?? "n/a"}</Badge>
	            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Pages</span>
              <span className="font-medium">{selectedPages.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Characters</span>
              <span className="font-medium">{selectedCharacters.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Settings</span>
              <span className="font-medium">{selectedSettings.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Jobs</span>
              <span className="font-medium">{selectedJobs.length}</span>
            </div>
          </div>
        </section>
        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <RefreshCcwIcon className="size-4 text-primary" aria-hidden="true" />
            <h3 className="font-semibold">Recent Jobs</h3>
          </div>
          <div className="mt-4 space-y-3">
            {selectedJobs.map((job) => (
              <div key={job.id} className="rounded-2xl border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium capitalize">{job.step}</p>
                  <Badge variant="secondary" className="rounded-md">{job.status}</Badge>
                </div>
                <p className="mt-2 line-clamp-3 break-words text-xs text-muted-foreground">{job.prompt}</p>
              </div>
            ))}
          </div>
        </section>
      </aside>
    </div>
  )
}
