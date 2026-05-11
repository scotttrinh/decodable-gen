"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ArrowLeftIcon, ImageIcon, SaveIcon, ScrollTextIcon, SparklesIcon, UsersIcon } from "lucide-react"
import { toast } from "sonner"

import {
  generatePageIllustrationAction,
  savePageAction,
  selectPageIllustrationAction,
} from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DecodabilityPageFindings } from "@/components/decodability-ui"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { getPageIllustrationAltText, resolvePageIllustration } from "@/modules/book/illustration-selection"
import { cn } from "@/lib/utils"
import type { Page } from "@/modules/book/types"
import type { DecodabilityPageReport } from "@/modules/decodability/types"
import type { Illustration } from "@/modules/generation/types"
import type { BookWorkspaceView as BookWorkspace } from "@/modules/workspace/types"

type PageStudioProps = {
  workspace: BookWorkspace
  page: Page
  decodability?: DecodabilityPageReport
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))
}

export function PageStudio({ workspace, page, decodability }: PageStudioProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const selectedBook = workspace.selectedBook
  const selectedWorld = workspace.selectedWorld

  const worldCharacters = selectedWorld
    ? workspace.characters.filter((c) => c.worldId === selectedWorld.id)
    : []
  const worldSettings = selectedWorld
    ? workspace.settings.filter((s) => s.worldId === selectedWorld.id)
    : []

  const illustrations = workspace.illustrations
    .filter((i) => i.pageId === page.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const currentIllustration = resolvePageIllustration(page, illustrations)
  const currentIllustrationAlt = getPageIllustrationAltText(page, currentIllustration)

  const [textForm, setTextForm] = React.useState({
    title: page.title,
    text: page.text,
    phonics: page.phonics.join(", "),
    vocabulary: page.vocabulary.join(", "),
  })

  const [illustrationPrompt, setIllustrationPrompt] = React.useState(page.illustrationPrompt)

  const [assetsForm, setAssetsForm] = React.useState({
    characterIds: page.characterIds,
    settingIds: page.settingIds,
    settingDescription: page.settingDescription ?? "",
  })

  const savePage = (
    extra?: Partial<{
      characterIds: string[]
      settingIds: string[]
      settingDescription: string
    }>,
  ) => {
    if (!selectedBook) return
    startTransition(async () => {
      await savePageAction({
        bookId: selectedBook.id,
        pageId: page.id,
        title: textForm.title,
        text: textForm.text,
        illustrationPrompt,
        phonics: textForm.phonics,
        vocabulary: textForm.vocabulary,
        characterIds: extra?.characterIds ?? assetsForm.characterIds,
        settingIds: extra?.settingIds ?? assetsForm.settingIds,
        settingDescription: extra?.settingDescription ?? assetsForm.settingDescription,
      })
      toast.success("Page saved")
      router.refresh()
    })
  }

  const selectIllustration = (illustrationId: string) => {
    if (!selectedBook) return
    startTransition(async () => {
      await selectPageIllustrationAction({
        bookId: selectedBook.id,
        pageId: page.id,
        illustrationId,
      })
      toast.success("Illustration selected")
      router.refresh()
    })
  }

  const generateIllustration = () => {
    if (!selectedBook) return
    startTransition(async () => {
      await generatePageIllustrationAction({
        bookId: selectedBook.id,
        pageId: page.id,
        prompt: illustrationPrompt,
      })
      toast.success("Illustration generated")
      router.refresh()
    })
  }

  const toggleCharacter = (characterId: string) => {
    setAssetsForm((current) => ({
      ...current,
      characterIds: current.characterIds.includes(characterId)
        ? current.characterIds.filter((id) => id !== characterId)
        : [...current.characterIds, characterId],
    }))
  }

  const toggleSetting = (settingId: string) => {
    setAssetsForm((current) => ({
      ...current,
      settingIds: current.settingIds.includes(settingId)
        ? current.settingIds.filter((id) => id !== settingId)
        : [...current.settingIds, settingId],
    }))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        {selectedBook ? (
          <Link
            href={`/books/${selectedBook.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            Back to Book
          </Link>
        ) : null}
        <Badge variant="outline" className="rounded-md">
          Page {page.order}
        </Badge>
      </div>

      <div className="grid gap-4 xl:grid-cols-[20rem_minmax(0,1fr)_22rem]">
        {/* Left: text editing */}
        <div className="space-y-4">
          <DecodabilityPageFindings report={decodability} />
          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <ScrollTextIcon className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-semibold">Page Text</h2>
            </div>
            <div className="grid gap-3">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Title</span>
                <Input
                  value={textForm.title}
                  onChange={(event) => setTextForm((s) => ({ ...s, title: event.target.value }))}
                  disabled={isPending}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Text</span>
                <Textarea
                  value={textForm.text}
                  rows={6}
                  onChange={(event) => setTextForm((s) => ({ ...s, text: event.target.value }))}
                  disabled={isPending}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Phonics</span>
                <Input
                  value={textForm.phonics}
                  placeholder="sh, ch, th..."
                  onChange={(event) => setTextForm((s) => ({ ...s, phonics: event.target.value }))}
                  disabled={isPending}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Vocabulary</span>
                <Input
                  value={textForm.vocabulary}
                  placeholder="explore, discover..."
                  onChange={(event) => setTextForm((s) => ({ ...s, vocabulary: event.target.value }))}
                  disabled={isPending}
                />
              </label>
            </div>
            <Separator className="my-4" />
            <Button
              variant="outline"
              size="sm"
              className="w-full rounded-xl"
              onClick={() => savePage()}
              disabled={isPending}
            >
              <SaveIcon className="size-4" aria-hidden="true" />
              Save Page
            </Button>
          </section>
        </div>

        {/* Center: illustration */}
        <div className="space-y-4">
          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="size-4 text-primary" aria-hidden="true" />
                <h2 className="font-semibold">Illustration</h2>
              </div>
              {currentIllustration ? (
                <Badge variant="secondary" className="rounded-md">
                  {illustrations.length} {illustrations.length === 1 ? "generation" : "generations"}
                </Badge>
              ) : (
                <Badge variant="outline" className="rounded-md">
                  None yet
                </Badge>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border bg-muted/30">
              {currentIllustration?.assetUrl ? (
                <div className="relative h-80 w-full">
                  <Image
                    src={currentIllustration.assetUrl}
                    alt={currentIllustrationAlt}
                    fill
                    unoptimized
                    sizes="100vw"
                    className="object-contain"
                  />
                </div>
              ) : (
                <div className="grid h-80 place-items-center p-8 text-center text-sm text-muted-foreground">
                  No illustration yet. Add a prompt below and click Generate.
                </div>
              )}
            </div>

            {illustrations.length > 0 ? (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {illustrations.map((illus: Illustration) =>
                  illus.assetUrl ? (
                    <button
                      key={illus.id}
                      type="button"
                      onClick={() => selectIllustration(illus.id)}
                        className={cn(
                          "shrink-0 overflow-hidden rounded-xl border-2 transition-all",
                          illus.id === currentIllustration?.id
                            ? "border-primary ring-2 ring-primary/20"
                            : "border-transparent opacity-60 hover:opacity-100",
                      )}
                      title={formatTimestamp(illus.updatedAt)}
                      disabled={isPending}
                    >
                        <Image
                          src={illus.assetUrl}
                        alt={`Page ${page.order} illustration from ${formatTimestamp(illus.updatedAt)}`}
                          width={112}
                          height={80}
                          unoptimized
                          className="h-20 w-28 object-cover"
                        />
                    </button>
                  ) : null,
                )}
              </div>
            ) : null}

            <Separator className="my-4" />

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Illustration Prompt</span>
              <Textarea
                value={illustrationPrompt}
                rows={4}
                placeholder="Describe the scene for this page..."
                onChange={(event) => setIllustrationPrompt(event.target.value)}
                disabled={isPending}
              />
            </label>

            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full rounded-xl"
              onClick={generateIllustration}
              disabled={isPending || !illustrationPrompt.trim()}
            >
              <SparklesIcon className="size-4" aria-hidden="true" />
              {isPending ? "Generating…" : "Generate Illustration"}
            </Button>
          </section>
        </div>

        {/* Right: world assets */}
        <div className="space-y-4">
          <section className="rounded-3xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <UsersIcon className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-semibold">World Assets</h2>
            </div>

            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-medium">Characters on this page</p>
                {worldCharacters.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {worldCharacters.map((character) => {
                      const isSelected = assetsForm.characterIds.includes(character.id)
                      return (
                        <Button
                          key={character.id}
                          type="button"
                          variant={isSelected ? "default" : "outline"}
                          size="sm"
                          className="rounded-full"
                          onClick={() => toggleCharacter(character.id)}
                          disabled={isPending}
                        >
                          {character.name}
                        </Button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No characters in this world yet.</p>
                )}
              </div>

              <Separator />

              <div>
                <p className="mb-2 text-sm font-medium">Settings on this page</p>
                {worldSettings.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {worldSettings.map((setting) => {
                      const isSelected = assetsForm.settingIds.includes(setting.id)
                      return (
                        <Button
                          key={setting.id}
                          type="button"
                          variant={isSelected ? "default" : "outline"}
                          size="sm"
                          className="rounded-full"
                          onClick={() => toggleSetting(setting.id)}
                          disabled={isPending}
                        >
                          {setting.name}
                        </Button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No named settings in this world yet.</p>
                )}
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Setting description</span>
                <p className="text-xs text-muted-foreground">
                  Describe an ad-hoc setting not covered by a named Setting above.
                </p>
                <Textarea
                  value={assetsForm.settingDescription}
                  rows={3}
                  placeholder="A foggy dock at sunrise, weathered wooden planks..."
                  onChange={(event) =>
                    setAssetsForm((s) => ({ ...s, settingDescription: event.target.value }))
                  }
                  disabled={isPending}
                />
              </label>
            </div>

            <Separator className="my-4" />

            <Button
              variant="outline"
              size="sm"
              className="w-full rounded-xl"
              onClick={() => savePage()}
              disabled={isPending}
            >
              <SaveIcon className="size-4" aria-hidden="true" />
              Save Assets
            </Button>
          </section>
        </div>
      </div>
    </div>
  )
}
