"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  FileTextIcon,
  ImageIcon,
  Layers3Icon,
  PlusIcon,
  RefreshCcwIcon,
  SaveIcon,
  SparklesIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  createCharacterAction,
  createSettingAction,
  generateCharacterImageAction,
  generateSettingImageAction,
  setCharacterReferenceImageAction,
  setSettingReferenceImageAction,
  updateCharacterAction,
  updateSettingAction,
} from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import type { BookWorkspaceView as BookWorkspace } from "@/modules/workspace/types"
import type { Character, ImageGeneration, Setting } from "@/modules/canon/types"

type AssetStudioProps = {
  workspace: BookWorkspace
  selectedBookId?: string
  selectedWorldId?: string
}

type SelectedKind = "character" | "setting"

type EditorState = {
  name: string
  description: string
  visualNotes: string
  sensoryNotes: string
  continuityNotes: string
  styleGuide: string
  adjustments: string
}

function emptyEditorState(subject?: Character | Setting): EditorState {
  if (!subject) {
    return {
      name: "",
      description: "",
      visualNotes: "",
      sensoryNotes: "",
      continuityNotes: "",
      styleGuide: "",
      adjustments: "",
    }
  }

  return {
    name: subject.name,
    description: subject.description,
    visualNotes: "visualNotes" in subject ? subject.visualNotes : "",
    sensoryNotes: "sensoryNotes" in subject ? subject.sensoryNotes : "",
    continuityNotes: subject.continuityNotes,
    styleGuide: subject.styleGuide ?? "",
    adjustments: "",
  }
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value))
}

function subjectTitle(kind: SelectedKind) {
  return kind === "character" ? "Character" : "Setting"
}

type AssetEditorPaneProps = {
  workspace: BookWorkspace
  kind: SelectedKind
  selectedWorld: NonNullable<BookWorkspace["selectedWorld"]>
  selectedBookForWorld?: BookWorkspace["selectedBook"]
  selectedSubject?: Character | Setting
}

function AssetEditorPane({
  workspace,
  kind,
  selectedWorld,
  selectedBookForWorld,
  selectedSubject,
}: AssetEditorPaneProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()
  const [editor, setEditor] = React.useState(() => emptyEditorState(selectedSubject))

  const generations = selectedSubject
    ? workspace.imageGenerations
        .filter(
          (generation) =>
            generation.worldId === selectedWorld.id &&
            generation.subjectKind === kind &&
            generation.subjectId === selectedSubject.id,
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : []

  const currentReferenceImage = selectedSubject?.referenceImageUrl

  const saveSubject = () => {
    if (!selectedSubject) return
    startTransition(async () => {
      if (kind === "character") {
        await updateCharacterAction({
          characterId: selectedSubject.id,
          name: editor.name,
          description: editor.description,
          visualNotes: editor.visualNotes,
          continuityNotes: editor.continuityNotes,
          styleGuide: editor.styleGuide,
        })
      } else {
        await updateSettingAction({
          settingId: selectedSubject.id,
          name: editor.name,
          description: editor.description,
          sensoryNotes: editor.sensoryNotes,
          continuityNotes: editor.continuityNotes,
          styleGuide: editor.styleGuide,
        })
      }
      toast.success(`${subjectTitle(kind)} saved`)
      router.refresh()
    })
  }

  const generateSubject = (mode: "generate" | "adjust") => {
    if (!selectedSubject) return
    startTransition(async () => {
      if (kind === "character") {
        await generateCharacterImageAction({
          characterId: selectedSubject.id,
          mode,
          adjustments: editor.adjustments,
          name: editor.name,
          description: editor.description,
          visualNotes: editor.visualNotes,
          continuityNotes: editor.continuityNotes,
          styleGuide: editor.styleGuide,
        })
      } else {
        await generateSettingImageAction({
          settingId: selectedSubject.id,
          mode,
          adjustments: editor.adjustments,
          name: editor.name,
          description: editor.description,
          sensoryNotes: editor.sensoryNotes,
          continuityNotes: editor.continuityNotes,
          styleGuide: editor.styleGuide,
        })
      }
      toast.success(mode === "adjust" ? "Image adjusted" : "Image generated")
      router.refresh()
    })
  }

  const promoteGeneration = (generationId: string) => {
    if (!selectedSubject) return
    startTransition(async () => {
      if (kind === "character") {
        await setCharacterReferenceImageAction({
          characterId: selectedSubject.id,
          generationId,
        })
      } else {
        await setSettingReferenceImageAction({
          settingId: selectedSubject.id,
          generationId,
        })
      }
      toast.success("Reference image updated")
      router.refresh()
    })
  }

  const recentJobs = selectedBookForWorld
    ? workspace.generationJobs.filter((job) => job.bookId === selectedBookForWorld.id).slice(-6).reverse()
    : []

  return (
    <main className="space-y-4">
      <section className="rounded-3xl border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge className="rounded-md capitalize">{kind}</Badge>
              <Link
                href={`/worlds/${selectedWorld.id}`}
                className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Badge variant="outline" className="rounded-md">
                  {selectedWorld.name}
                </Badge>
              </Link>
              {selectedBookForWorld ? (
                <Link
                  href={`/books/${selectedBookForWorld.id}`}
                  className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Badge variant="outline" className="rounded-md">
                    {selectedBookForWorld.title}
                  </Badge>
                </Link>
              ) : null}
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {selectedSubject?.name || `Untitled ${subjectTitle(kind)}`}
            </h2>
            <p className="max-w-3xl text-sm text-muted-foreground">
              Edit the canonical asset here, then generate image history directly against the subject instead of a separate sheet blob.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={saveSubject} disabled={isPending || !selectedSubject}>
              <SaveIcon className="size-4" aria-hidden="true" />
              Save
            </Button>
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => generateSubject("generate")} disabled={isPending || !selectedSubject}>
              <SparklesIcon className="size-4" aria-hidden="true" />
              Generate
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => generateSubject("adjust")}
              disabled={isPending || !selectedSubject || !editor.adjustments.trim()}
            >
              <RefreshCcwIcon className="size-4" aria-hidden="true" />
              Adjust
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <ImageIcon className="size-4 text-primary" aria-hidden="true" />
              <h3 className="font-semibold">Canon Fields</h3>
            </div>
            <div className="grid gap-3">
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <span className="font-medium">Name</span>
                <Input value={editor.name} onChange={(event) => setEditor((state) => ({ ...state, name: event.target.value }))} autoComplete="off" />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <span className="font-medium">Description</span>
                <Textarea
                  value={editor.description}
                  rows={4}
                  onChange={(event) => setEditor((state) => ({ ...state, description: event.target.value }))}
                />
              </label>
              {kind === "character" ? (
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Visual Notes</span>
                  <Textarea
                    value={editor.visualNotes}
                    rows={4}
                    onChange={(event) => setEditor((state) => ({ ...state, visualNotes: event.target.value }))}
                  />
                </label>
              ) : (
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Sensory Notes</span>
                  <Textarea
                    value={editor.sensoryNotes}
                    rows={4}
                    onChange={(event) => setEditor((state) => ({ ...state, sensoryNotes: event.target.value }))}
                  />
                </label>
              )}
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <span className="font-medium">Continuity Notes</span>
                <Textarea
                  value={editor.continuityNotes}
                  rows={3}
                  onChange={(event) => setEditor((state) => ({ ...state, continuityNotes: event.target.value }))}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Style Guide</span>
                  <Select
                    value=""
                    onValueChange={(value) => {
                      setEditor((state) => ({ ...state, styleGuide: value }))
                    }}
                  >
                    <SelectTrigger className="h-8 w-fit border-none bg-transparent p-0 text-xs font-normal text-muted-foreground hover:text-foreground focus:ring-0">
                      <SelectValue placeholder="Preset Styles" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedWorld.styleGuide && (
                        <>
                          <SelectItem value={selectedWorld.styleGuide}>
                            World Style (Current)
                          </SelectItem>
                          <SelectSeparator />
                        </>
                      )}
                      {workspace.styles.map((style) => (
                        <SelectItem key={style.id} value={style.promptSnippet}>
                          {style.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Textarea
                  value={editor.styleGuide}
                  rows={3}
                  onChange={(event) => setEditor((state) => ({ ...state, styleGuide: event.target.value }))}
                />
              </label>
            </div>
          </section>

          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <SparklesIcon className="size-4 text-amber-600" aria-hidden="true" />
                <h3 className="font-semibold">Adjustment Notes</h3>
              </div>
              <Badge variant="outline" className="rounded-md">
                Optional
              </Badge>
            </div>
            <Textarea
              className="mt-3"
              value={editor.adjustments}
              rows={5}
              placeholder="Tighten silhouette, soften facial expression, add warmer rim light..."
              onChange={(event) => setEditor((state) => ({ ...state, adjustments: event.target.value }))}
            />
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers3Icon className="size-4 text-primary" aria-hidden="true" />
                <h3 className="font-semibold">Reference Image</h3>
              </div>
              {currentReferenceImage ? (
                <Badge variant="secondary" className="rounded-md">
                  Current
                </Badge>
              ) : (
                <Badge variant="outline" className="rounded-md">
                  None
                </Badge>
              )}
            </div>
            <div className="overflow-hidden rounded-2xl border bg-muted/30">
              {currentReferenceImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentReferenceImage}
                  alt={`${selectedSubject?.name ?? "subject"} reference`}
                  className="h-80 w-full object-contain"
                />
              ) : (
                <div className="grid h-80 place-items-center p-8 text-center text-sm text-muted-foreground">
                  Generate and promote an image to set the canonical reference.
                </div>
              )}
            </div>
          </section>

          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <FileTextIcon className="size-4 text-primary" aria-hidden="true" />
              <h3 className="font-semibold">Generation History</h3>
            </div>
            <div className="mt-4 space-y-3">
              {generations.length ? (
                generations.map((generation: ImageGeneration) => (
                  <div key={generation.id} className="rounded-2xl border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{formatTimestamp(generation.createdAt)}</p>
                        <p className="text-xs text-muted-foreground">{generation.model}</p>
                      </div>
                      <Badge variant="secondary" className="rounded-md capitalize">
                        {generation.source}
                      </Badge>
                    </div>
                    {generation.prompt ? (
                      <p className="mt-2 line-clamp-4 text-xs text-muted-foreground">{generation.prompt}</p>
                    ) : null}
                    {generation.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={generation.imageUrl}
                        alt="Generated reference preview"
                        className="mt-3 h-28 w-full rounded-xl border object-cover"
                      />
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl"
                        onClick={() => promoteGeneration(generation.id)}
                        disabled={isPending}
                      >
                        Use as Reference
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No image generations yet for this asset.</p>
              )}
            </div>
          </section>

          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <FileTextIcon className="size-4 text-primary" aria-hidden="true" />
              <h3 className="font-semibold">Recent Jobs</h3>
            </div>
            <div className="mt-4 space-y-3">
              {recentJobs.length ? (
                recentJobs.map((job) => (
                  <div key={job.id} className="rounded-2xl border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium capitalize">{job.step}</p>
                      <Badge variant="secondary" className="rounded-md">
                        {job.status}
                      </Badge>
                    </div>
                    <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">{job.prompt}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No recent generation jobs for this world.</p>
              )}
            </div>
          </section>
        </div>
      </section>
    </main>
  )
}

export function AssetStudio({ workspace, selectedBookId, selectedWorldId }: AssetStudioProps) {
  const router = useRouter()
  const selectedBook = selectedBookId ? workspace.books.find((book) => book.id === selectedBookId) : undefined
  const selectedWorld =
    (selectedWorldId ? workspace.worlds.find((world) => world.id === selectedWorldId) : undefined) ??
    (selectedBook ? workspace.worlds.find((world) => world.id === selectedBook.worldId) : undefined) ??
    workspace.selectedWorld ??
    workspace.worlds[0]
  const selectedBookForWorld =
    selectedBook ?? (selectedWorld ? workspace.books.find((book) => book.worldId === selectedWorld.id) : undefined)

  const [isPending, startTransition] = React.useTransition()
  const [kind, setKind] = React.useState<SelectedKind>("character")
  const worldCharacters = selectedWorld ? workspace.characters.filter((character) => character.worldId === selectedWorld.id) : []
  const worldSettings = selectedWorld ? workspace.settings.filter((setting) => setting.worldId === selectedWorld.id) : []
  const subjectList = kind === "character" ? worldCharacters : worldSettings
  const [selectedId, setSelectedId] = React.useState<string>(subjectList[0]?.id ?? "")
  const selectedSubject =
    kind === "character"
      ? worldCharacters.find((character) => character.id === selectedId) ?? worldCharacters[0]
      : worldSettings.find((setting) => setting.id === selectedId) ?? worldSettings[0]

  if (!selectedWorld) {
    return (
      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">World Assets</p>
        <h2 className="mt-2 text-2xl font-semibold">Pick a world to open the canon editor</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Characters, settings, and image generations are scoped to a world so the reusable canon stays consistent across books.
        </p>
      </section>
    )
  }

  const createSubject = (nextKind: SelectedKind) => {
    startTransition(async () => {
      const subject =
        nextKind === "character"
          ? await createCharacterAction({ worldId: selectedWorld.id })
          : await createSettingAction({ worldId: selectedWorld.id })
      setKind(nextKind)
      setSelectedId(subject.id)
      toast.success(`${subjectTitle(nextKind)} created`)
      router.refresh()
    })
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[18rem_minmax(0,1fr)_20rem]">
      <aside className="space-y-4">
        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Canon Library</p>
              <h2 className="text-lg font-semibold">{worldCharacters.length + worldSettings.length} Assets</h2>
            </div>
            <Layers3Icon className="size-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <Separator className="my-4" />
          <div className="space-y-2">
            <Button
              variant={kind === "character" ? "default" : "outline"}
              className="w-full justify-start rounded-xl"
              onClick={() => {
                setKind("character")
                setSelectedId(worldCharacters[0]?.id ?? "")
              }}
            >
              Characters
            </Button>
            <Button
              variant={kind === "setting" ? "default" : "outline"}
              className="w-full justify-start rounded-xl"
              onClick={() => {
                setKind("setting")
                setSelectedId(worldSettings[0]?.id ?? "")
              }}
            >
              Settings
            </Button>
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Create Asset</h3>
            <PlusIcon className="size-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-3 grid gap-2">
            <Button
              variant="outline"
              size="sm"
              className="justify-start rounded-xl"
              onClick={() => createSubject("character")}
              disabled={isPending}
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              New Character
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="justify-start rounded-xl"
              onClick={() => createSubject("setting")}
              disabled={isPending}
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              New Setting
            </Button>
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <ImageIcon className="size-4 text-primary" aria-hidden="true" />
            <h3 className="font-semibold">Assets</h3>
          </div>
          <div className="mt-3 space-y-2">
            {subjectList.map((subject) => (
              <button
                key={subject.id}
                type="button"
                onClick={() => setSelectedId(subject.id)}
                className={`block w-full rounded-2xl border px-3 py-2 text-left transition-colors hover:bg-muted/60 ${
                  subject.id === selectedSubject?.id ? "border-primary bg-primary/5" : "border-border"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{subject.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {kind === "character"
                        ? (subject as Character).visualNotes || subject.description
                        : (subject as Setting).sensoryNotes || subject.description}
                    </p>
                  </div>
                  <Badge variant="outline" className="rounded-md capitalize">
                    {kind}
                  </Badge>
                </div>
              </button>
            ))}
          </div>
        </section>
      </aside>

      {selectedWorld ? (
        <AssetEditorPane
          key={`${kind}:${selectedSubject?.id ?? "none"}`}
          workspace={workspace}
          kind={kind}
          selectedWorld={selectedWorld}
          selectedBookForWorld={selectedBookForWorld}
          selectedSubject={selectedSubject}
        />
      ) : null}
    </div>
  )
}
