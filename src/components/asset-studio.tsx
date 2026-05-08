"use client"
/* eslint-disable react-hooks/set-state-in-effect */

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowRightIcon,
  FileTextIcon,
  ImageIcon,
  Layers3Icon,
  PlusIcon,
  RefreshCcwIcon,
  SaveIcon,
  SparklesIcon,
} from "lucide-react"

import {
  createAssetProjectAction,
  createAssetProjectVersionAction,
  generateAssetProjectAction,
  linkAssetProjectImageAction,
  lockAssetProjectVersionAction,
  restoreAssetProjectVersionAction,
  saveAssetProjectAction,
} from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  assetStyleGuideOptions,
  composeAssetPrompt,
  getAssetProjectImageOutput,
  getDefaultAssetLayoutSpec,
  isAssetProjectImageOutput,
} from "@/modules/asset/prompt"
import type {
  AssetProjectImageOutput,
  AssetProjectKind,
  AssetProjectOutput,
} from "@/modules/asset/types"
import type { BookWorkspaceView as BookWorkspace } from "@/modules/workspace/types"
import { toast } from "sonner"

type AssetStudioProps = {
  workspace: BookWorkspace
  selectedBookId?: string
  selectedWorldId?: string
}

type AssetFormState = {
  projectId: string
  kind: AssetProjectKind
  name: string
  description: string
  styleGuide: string
  continuityNotes: string
  prompt: string
  adjustments: string
  generatedOutput: AssetProjectOutput
}

function buildEmptyOutput(kind: AssetProjectKind): AssetProjectImageOutput {
  return {
    kind,
    prompt: "",
  }
}

function buildFormState(project?: BookWorkspace["assetProjects"][number]): AssetFormState {
  const fallbackKind: AssetProjectKind = project?.kind ?? "character"
  const imageOutput = project ? getAssetProjectImageOutput(project) : undefined

  return {
    projectId: project?.id ?? "",
    kind: fallbackKind,
    name: project?.name ?? "",
    description: project?.description ?? "",
    styleGuide: project?.styleGuide ?? "",
    continuityNotes: project?.continuityNotes ?? "",
    prompt: project?.prompt ?? "",
    adjustments: imageOutput?.tweaks ?? "",
    generatedOutput: imageOutput ?? buildEmptyOutput(fallbackKind),
  }
}

export function AssetStudio({ workspace, selectedBookId, selectedWorldId }: AssetStudioProps) {
  const router = useRouter()
  const selectedBookById = selectedBookId ? workspace.books.find((book) => book.id === selectedBookId) : undefined
  const selectedWorld =
    (selectedWorldId ? workspace.worlds.find((world) => world.id === selectedWorldId) : undefined) ??
    (selectedBookById ? workspace.worlds.find((world) => world.id === selectedBookById.worldId) : undefined) ??
    workspace.selectedWorld ??
    workspace.worlds[0]
  const selectedBook =
    selectedBookById ?? (selectedWorld ? workspace.books.find((book) => book.worldId === selectedWorld.id) : undefined)
  const worldProjects = selectedWorld ? workspace.assetProjects.filter((project) => project.worldId === selectedWorld.id) : []
  const [selectedProjectId, setSelectedProjectId] = React.useState(worldProjects[0]?.id ?? "")
  const selectedProject = worldProjects.find((project) => project.id === selectedProjectId) ?? worldProjects[0]
  const selectedProjectVersions = selectedProject
    ? workspace.assetProjectVersions.filter((version) => version.assetProjectId === selectedProject.id)
    : []
  const selectedJobs = selectedBook
    ? workspace.generationJobs.filter((job) => job.bookId === selectedBook.id && job.step === "asset-sheet").slice(-6).reverse()
    : []

  const [isPending, startTransition] = React.useTransition()
  const [versionLabel, setVersionLabel] = React.useState("Reference candidate")
  const [promptLinked, setPromptLinked] = React.useState(true)
  const [formState, setFormState] = React.useState(() => buildFormState(selectedProject))

  React.useEffect(() => {
    const nextProject = worldProjects.find((project) => project.id === selectedProjectId) ?? worldProjects[0]
    if (!nextProject) return
    if (nextProject.id !== selectedProjectId) {
      setSelectedProjectId(nextProject.id)
    }
    setFormState(buildFormState(nextProject))
    setPromptLinked(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWorld?.id, worldProjects.length, selectedProjectId])

  const composedPrompt = composeAssetPrompt({
    name: formState.name,
    kind: formState.kind,
    description: formState.description,
    styleGuide: formState.styleGuide,
    layoutSpec: selectedProject?.layoutSpec ?? getDefaultAssetLayoutSpec(formState.kind),
    continuityNotes: formState.continuityNotes,
  })

  React.useEffect(() => {
    if (!promptLinked) return
    setFormState((state) => (state.prompt === composedPrompt ? state : { ...state, prompt: composedPrompt }))
  }, [composedPrompt, promptLinked])

  const selectedWorldBook =
    selectedBook ?? (selectedWorld ? workspace.books.find((book) => book.worldId === selectedWorld.id) : undefined)

  if (!selectedWorld) {
    return (
      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">World Assets</p>
        <h2 className="mt-2 text-2xl font-semibold">Pick a world to open the catalog</h2>
        <p className="mt-2 text-sm text-muted-foreground">Asset sheets are scoped to a world so the reusable character and setting canon stays consistent across books.</p>
      </section>
    )
  }

  const selectedImageOutput = isAssetProjectImageOutput(formState.generatedOutput) ? formState.generatedOutput : undefined
  const previewImageUrl = selectedImageOutput?.imageUrl

  const linkedEntity =
    formState.kind === "character"
      ? workspace.characters.find((character) => character.id === selectedProject?.assetId) ??
        workspace.characters.find(
          (character) =>
            character.worldId === selectedWorld?.id &&
            character.name.trim().toLowerCase() === formState.name.trim().toLowerCase(),
        )
      : workspace.settings.find((setting) => setting.id === selectedProject?.assetId) ??
        workspace.settings.find(
          (setting) =>
            setting.worldId === selectedWorld?.id &&
            setting.name.trim().toLowerCase() === formState.name.trim().toLowerCase(),
        )

  const linkedImageUrl = linkedEntity?.referenceImageUrl
  const isLinked = Boolean(previewImageUrl && linkedImageUrl && previewImageUrl === linkedImageUrl)

  const handleCreate = (kind: AssetProjectKind) => {
    startTransition(async () => {
      if (!selectedWorldBook) {
        toast.error("Create a book in this world before adding sheets")
        return
      }
      const project = await createAssetProjectAction({
        bookId: selectedWorldBook.id,
        worldId: selectedWorld.id,
        kind,
        description: "",
      })
      toast.success(`${kind === "character" ? "Character" : "Setting"} sheet created`)
      setSelectedProjectId(project.id)
      setFormState(buildFormState(project))
      setPromptLinked(true)
      router.refresh()
    })
  }

  const saveProject = () => {
    startTransition(async () => {
      if (!selectedProject) return
      await saveAssetProjectAction({
        projectId: selectedProject.id,
        name: formState.name,
        description: formState.description,
        styleGuide: formState.styleGuide,
        layoutSpec: selectedProject.layoutSpec,
        continuityNotes: formState.continuityNotes,
        prompt: formState.prompt,
        generatedOutput: selectedImageOutput
          ? { ...selectedImageOutput, tweaks: formState.adjustments }
          : formState.generatedOutput,
      })
      toast.success("Asset project saved")
      router.refresh()
    })
  }

  const generateProject = (mode: "generate" | "adjust") => {
    startTransition(async () => {
      if (!selectedProject) return
      const result = await generateAssetProjectAction({
        projectId: selectedProject.id,
        name: formState.name,
        description: formState.description,
        styleGuide: formState.styleGuide,
        continuityNotes: formState.continuityNotes,
        prompt: formState.prompt,
        mode,
        adjustments: formState.adjustments,
      })
      setFormState(buildFormState(result.project))
      setPromptLinked(true)
      toast.success(mode === "adjust" ? "Image adjusted" : "Image generated")
      router.refresh()
    })
  }

  const linkProjectImage = () => {
    startTransition(async () => {
      if (!selectedProject) return
      await linkAssetProjectImageAction({ projectId: selectedProject.id })
      toast.success(`${selectedProject.kind === "character" ? "Character" : "Setting"} image linked`)
      router.refresh()
    })
  }

  const createVersion = () => {
    startTransition(async () => {
      if (!selectedProject) return
      await createAssetProjectVersionAction({ projectId: selectedProject.id, label: versionLabel })
      toast.success("Version created")
      router.refresh()
    })
  }

  const previewAspectClass = formState.kind === "character" ? "aspect-[4/5]" : "aspect-video"

  return (
    <div className="grid gap-4 xl:grid-cols-[18rem_minmax(0,1fr)_20rem]">
      <aside className="space-y-4">
        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Asset Library</p>
              <h2 className="text-lg font-semibold">{worldProjects.length} Sheets</h2>
            </div>
            <ImageIcon className="size-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <Separator className="my-4" />
          <div className="space-y-2">
            {worldProjects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => setSelectedProjectId(project.id)}
                className={`block w-full rounded-2xl border px-3 py-2 text-left transition-colors hover:bg-muted/60 ${
                  project.id === selectedProject?.id ? "border-primary bg-primary/5" : "border-border"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{project.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{project.kind}</p>
                  </div>
                  <Badge variant="outline" className="rounded-md capitalize">
                    {project.kind}
                  </Badge>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Create Sheet</h3>
            <PlusIcon className="size-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-3 grid gap-2">
              <Button
                variant="outline"
                size="sm"
                className="justify-start rounded-xl"
                onClick={() => handleCreate("character")}
                disabled={isPending || !selectedWorldBook}
              >
                <PlusIcon className="size-4" aria-hidden="true" />
                New Character
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="justify-start rounded-xl"
                onClick={() => handleCreate("setting")}
                disabled={isPending || !selectedWorldBook}
              >
                <PlusIcon className="size-4" aria-hidden="true" />
                New Setting
              </Button>
          </div>
        </section>
      </aside>

      <main className="space-y-4">
        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge className="rounded-md capitalize">{formState.kind}</Badge>
                {selectedWorld ? (
                  <Link href={`/worlds/${selectedWorld.id}`} className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    <Badge variant="outline" className="rounded-md">{selectedWorld.name}</Badge>
                  </Link>
                ) : null}
                {selectedWorldBook ? (
                  <Link href={`/books/${selectedWorldBook.id}`} className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    <Badge variant="outline" className="rounded-md">{selectedWorldBook.title}</Badge>
                  </Link>
                ) : null}
                {isLinked ? (
                  <Badge variant="secondary" className="rounded-md">Linked</Badge>
                ) : (
                  <Badge variant="outline" className="rounded-md">Not linked</Badge>
                )}
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">{formState.name || "Untitled sheet"}</h2>
              <p className="max-w-3xl text-sm text-muted-foreground">
                Character sheets should feel like a game concept page with repeatable poses. Setting sheets should feel like a usable landscape reference for later page composition.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={saveProject} disabled={isPending}>
                <SaveIcon className="size-4" aria-hidden="true" />
                Save
              </Button>
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => generateProject("generate")} disabled={isPending}>
                <SparklesIcon className="size-4" aria-hidden="true" />
                Generate
              </Button>
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => generateProject("generate")} disabled={isPending || !previewImageUrl}>
                <RefreshCcwIcon className="size-4" aria-hidden="true" />
                Regenerate
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={() => generateProject("adjust")}
                disabled={isPending || !previewImageUrl || !formState.adjustments.trim()}
              >
                <RefreshCcwIcon className="size-4" aria-hidden="true" />
                Adjust
              </Button>
              <Button variant="default" size="sm" className="rounded-xl" onClick={linkProjectImage} disabled={isPending || !previewImageUrl}>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
                Apply Image
              </Button>
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="space-y-4">
            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <ImageIcon className="size-4 text-primary" aria-hidden="true" />
                <h3 className="font-semibold">Studio Fields</h3>
              </div>
              <div className="grid gap-3">
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Character / Setting Name</span>
                  <Input
                    value={formState.name}
                    onChange={(event) => {
                      setPromptLinked(true)
                      setFormState((state) => ({ ...state, name: event.target.value }))
                    }}
                    autoComplete="off"
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Visual Description</span>
                  <Textarea
                    value={formState.description}
                    rows={4}
                    onChange={(event) => {
                      setPromptLinked(true)
                      setFormState((state) => ({ ...state, description: event.target.value }))
                    }}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Style Preset</span>
                  <Select
                    value={formState.styleGuide || assetStyleGuideOptions[0].guide}
                    onValueChange={(value) => {
                      setPromptLinked(true)
                      setFormState((state) => ({ ...state, styleGuide: value ?? assetStyleGuideOptions[0].guide }))
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select style" />
                    </SelectTrigger>
                    <SelectContent>
                      {assetStyleGuideOptions.map((option) => (
                        <SelectItem key={option.id} value={option.guide}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                  <span className="font-medium">Continuity Notes</span>
                  <Textarea
                    value={formState.continuityNotes}
                    rows={3}
                    onChange={(event) => {
                      setFormState((state) => ({ ...state, continuityNotes: event.target.value }))
                    }}
                  />
                </label>
              </div>
            </section>

            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <SparklesIcon className="size-4 text-amber-600" aria-hidden="true" />
                  <h3 className="font-semibold">Image Prompt</h3>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => {
                    setFormState((state) => ({ ...state, prompt: composedPrompt }))
                    setPromptLinked(true)
                  }}
                >
                  Rebuild Prompt
                </Button>
              </div>
              <Textarea
                className="mt-3"
                value={formState.prompt}
                rows={12}
                onChange={(event) => {
                  setPromptLinked(false)
                  setFormState((state) => ({ ...state, prompt: event.target.value }))
                }}
              />
              <p className="mt-2 text-xs text-muted-foreground">
                The prompt stays linked to the structured fields until you edit it manually. The generate action uses the live prompt that is currently in this box.
              </p>
            </section>

            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <RefreshCcwIcon className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">Adjustments</h3>
                </div>
                <Badge variant="outline" className="rounded-md">Optional</Badge>
              </div>
              <Textarea
                className="mt-3"
                value={formState.adjustments}
                rows={5}
                placeholder="Tighten silhouette, soften facial expression, add warmer rim light, move the character into a more heroic stance..."
                onChange={(event) => {
                  setFormState((state) => ({ ...state, adjustments: event.target.value }))
                }}
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Adjustments are sent with the current preview image so the model can revise the composition instead of starting over from scratch.
              </p>
            </section>
          </div>

          <div className="space-y-4">
            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers3Icon className="size-4 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">Preview</h3>
                </div>
                {previewImageUrl ? (
                  <Badge variant={isLinked ? "secondary" : "outline"} className="rounded-md">
                    {isLinked ? "Linked" : "Unlinked"}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="rounded-md">Waiting</Badge>
                )}
              </div>
              <div className={`overflow-hidden rounded-2xl border bg-muted/30 ${previewAspectClass}`}>
                {previewImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewImageUrl} alt={`${formState.kind} preview`} className="h-full w-full object-contain" />
                ) : (
                  <div className="grid h-full place-items-center p-8 text-center text-sm text-muted-foreground">
                    Generate an image to see the preview here.
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-3xl border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <FileTextIcon className="size-4 text-primary" aria-hidden="true" />
                <h3 className="font-semibold">Recent Jobs</h3>
              </div>
              <div className="mt-4 space-y-3">
                {selectedJobs.length ? (
                  selectedJobs.map((job) => (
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
                  <p className="text-sm text-muted-foreground">No asset generation jobs yet.</p>
                )}
              </div>
            </section>
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileTextIcon className="size-4 text-primary" aria-hidden="true" />
              <h3 className="font-semibold">Version History</h3>
            </div>
            <div className="flex items-center gap-2">
              <Input value={versionLabel} onChange={(event) => setVersionLabel(event.target.value)} className="w-56" />
              <Button onClick={createVersion} disabled={isPending || !selectedProject} className="rounded-xl">
                <PlusIcon className="size-4" aria-hidden="true" />
                Publish Sheet
              </Button>
            </div>
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Label</TableHead>
                  <TableHead>Locked</TableHead>
                  <TableHead>Snapshot</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedProjectVersions.map((version) => (
                  <TableRow key={version.id}>
                    <TableCell className="font-medium">{version.label}</TableCell>
                    <TableCell>{version.locked ? "Yes" : "No"}</TableCell>
                    <TableCell className="text-muted-foreground">{version.kind}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-xl"
                          onClick={() =>
                            restoreAssetProjectVersionAction({ versionId: version.id }).then(() => router.refresh())
                          }
                        >
                          Restore
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-xl"
                          onClick={() =>
                            lockAssetProjectVersionAction({
                              versionId: version.id,
                              locked: !version.locked,
                            }).then(() => router.refresh())
                          }
                        >
                          {version.locked ? "Unlock" : "Lock"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </main>
    </div>
  )
}
