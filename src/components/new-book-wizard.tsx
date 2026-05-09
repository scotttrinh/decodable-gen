"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeftIcon, ArrowRightIcon, PlusIcon, SparklesIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { createBookFromWizardAction } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ortonGillinghamFocuses } from "@/modules/book/og-focuses"
import type { World } from "@/modules/world/types"
import type { Character, Setting } from "@/modules/canon/types"
import type { ReadingLevel } from "@/modules/book/types"

type NewBookWizardProps = {
  worlds: World[]
  characters: Character[]
  settings: Setting[]
  initialWorldId?: string
}

type WorldChoice = string | "__new__"

const stepLabels = ["Idea", "Focus", "Cast", "Review"] as const

function splitFreeText(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function ChipToggle({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-full border border-primary bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
          : "rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground hover:bg-muted/60"
      }
    >
      {children}
    </button>
  )
}

export function NewBookWizard({ worlds, characters, settings, initialWorldId }: NewBookWizardProps) {
  const router = useRouter()
  const [step, setStep] = React.useState(0)
  const [isPending, startTransition] = React.useTransition()

  const [storyPrompt, setStoryPrompt] = React.useState("")
  const [title, setTitle] = React.useState("")
  const [worldChoice, setWorldChoice] = React.useState<WorldChoice>(
    initialWorldId ?? worlds[0]?.id ?? "__new__",
  )
  const [newWorldName, setNewWorldName] = React.useState("")
  const [newWorldTagline, setNewWorldTagline] = React.useState("")

  const [readingLevel, setReadingLevel] = React.useState<ReadingLevel>("level-1")
  const [targetPageCount, setTargetPageCount] = React.useState(8)
  const [ogFocusIds, setOgFocusIds] = React.useState<string[]>([])
  const [manualPhonics, setManualPhonics] = React.useState("")
  const [manualVocabulary, setManualVocabulary] = React.useState("")

  const [characterIds, setCharacterIds] = React.useState<string[]>([])
  const [settingIds, setSettingIds] = React.useState<string[]>([])

  const [scaffoldedCharacters, setScaffoldedCharacters] = React.useState<
    { name: string; description: string }[]
  >([])
  const [scaffoldedSettings, setScaffoldedSettings] = React.useState<
    { name: string; description: string }[]
  >([])

  const [newCharName, setNewCharName] = React.useState("")
  const [newCharDesc, setNewCharDesc] = React.useState("")
  const [newSettingName, setNewSettingName] = React.useState("")
  const [newSettingDesc, setNewSettingDesc] = React.useState("")

  const focusGroups = React.useMemo(() => {
    const groups = new Map<string, typeof ortonGillinghamFocuses>()
    for (const focus of ortonGillinghamFocuses) {
      const existing = groups.get(focus.group) ?? []
      existing.push(focus)
      groups.set(focus.group, existing)
    }
    return Array.from(groups.entries())
  }, [])

  const selectedWorld = worlds.find((world) => world.id === worldChoice)
  const worldCharacters = selectedWorld
    ? characters.filter((character) => character.worldId === selectedWorld.id)
    : []
  const worldSettings = selectedWorld
    ? settings.filter((setting) => setting.worldId === selectedWorld.id)
    : []

  const idleStepValid = (() => {
    switch (step) {
      case 0:
        if (!storyPrompt.trim()) return false
        if (worldChoice === "__new__") return newWorldName.trim().length > 0
        return Boolean(worldChoice)
      case 1:
        return targetPageCount >= 4
      case 2:
        return true
      case 3:
        return true
    }
  })()

  const submit = () => {
    startTransition(async () => {
      try {
        const payload = {
          worldId: worldChoice === "__new__" ? undefined : worldChoice,
          newWorld:
            worldChoice === "__new__"
              ? {
                  name: newWorldName.trim(),
                  tagline: newWorldTagline.trim() || undefined,
                }
              : undefined,
          storyPrompt: storyPrompt.trim(),
          title: title.trim() || undefined,
          readingLevel,
          targetPageCount,
          ogFocusIds,
          manualPhonics: splitFreeText(manualPhonics),
          manualVocabulary: splitFreeText(manualVocabulary),
          characterIds,
          settingIds,
          scaffoldedCharacters,
          scaffoldedSettings,
        }
        const result = await createBookFromWizardAction(payload)
        toast.success("Book scaffolded — refine the text in the editor")
        router.push(`/books/${result.bookId}`)
        router.refresh()
      } catch (error) {
        const message = error instanceof Error ? error.message : "Generation failed"
        toast.error(message)
      }
    })
  }

  return (
    <div className="space-y-6">
      <header className="rounded-[2rem] border bg-card/90 p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
              <SparklesIcon className="size-3.5" aria-hidden="true" />
              New Book
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">Scaffold a decodable story</h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Describe the idea, pick a phonics focus, and we&apos;ll generate the book metadata, outline, and page text.
              You&apos;ll refine the text and add illustrations in the editor.
            </p>
          </div>
          <Link
            href="/books"
            className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted/60"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            Library
          </Link>
        </div>

        <div className="mt-6 flex items-center gap-2">
          {stepLabels.map((label, index) => (
            <div key={label} className="flex items-center gap-2">
              <div
                className={
                  index === step
                    ? "flex size-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
                    : index < step
                      ? "flex size-7 items-center justify-center rounded-full bg-primary/20 text-xs font-semibold text-primary"
                      : "flex size-7 items-center justify-center rounded-full border border-border text-xs font-semibold text-muted-foreground"
                }
              >
                {index + 1}
              </div>
              <span
                className={
                  index === step ? "text-sm font-medium" : "text-sm text-muted-foreground"
                }
              >
                {label}
              </span>
              {index < stepLabels.length - 1 ? (
                <div className="h-px w-8 bg-border" aria-hidden="true" />
              ) : null}
            </div>
          ))}
        </div>
      </header>

      <section className="rounded-[2rem] border bg-card p-6 shadow-sm">
        {step === 0 ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium">Story idea</label>
              <Textarea
                value={storyPrompt}
                onChange={(event) => setStoryPrompt(event.target.value)}
                placeholder="A small fox finds a lost mitten in the snow and tries to return it…"
                rows={5}
              />
              <p className="text-xs text-muted-foreground">
                A sentence or two is plenty. The generator will expand this into title, summary, and pages.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Working title (optional)</label>
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="The generator will refine this"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">World</label>
                <Select
                  value={worldChoice}
                  onValueChange={(value) => setWorldChoice(value as WorldChoice)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a world" />
                  </SelectTrigger>
                  <SelectContent>
                    {worlds.map((world) => (
                      <SelectItem key={world.id} value={world.id}>
                        {world.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="__new__">+ New world…</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {worldChoice === "__new__" ? (
              <div className="grid gap-4 rounded-xl border bg-background p-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">New world name</label>
                  <Input
                    value={newWorldName}
                    onChange={(event) => setNewWorldName(event.target.value)}
                    placeholder="e.g. Mitten Hollow"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Tagline (optional)</label>
                  <Input
                    value={newWorldTagline}
                    onChange={(event) => setNewWorldTagline(event.target.value)}
                    placeholder="A snowy forest of small adventures"
                  />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Reading level</label>
                <Select
                  value={readingLevel}
                  onValueChange={(value) => setReadingLevel(value as ReadingLevel)}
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
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Target page count</label>
                <Input
                  type="number"
                  min={4}
                  value={targetPageCount}
                  onChange={(event) => setTargetPageCount(Number(event.target.value) || 4)}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <label className="text-sm font-medium">Orton-Gillingham focus</label>
                <span className="text-xs text-muted-foreground">
                  Selected: {ogFocusIds.length}
                </span>
              </div>
              <div className="space-y-3 rounded-xl border bg-background p-4">
                {focusGroups.map(([group, items]) => (
                  <div key={group} className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {group}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((focus) => {
                        const active = ogFocusIds.includes(focus.id)
                        return (
                          <ChipToggle
                            key={focus.id}
                            active={active}
                            onClick={() =>
                              setOgFocusIds((current) =>
                                active
                                  ? current.filter((id) => id !== focus.id)
                                  : [...current, focus.id],
                              )
                            }
                          >
                            {focus.label}
                          </ChipToggle>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Additional phonics (manual)</label>
                <Textarea
                  value={manualPhonics}
                  onChange={(event) => setManualPhonics(event.target.value)}
                  placeholder="e.g. silent k, qu"
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  Comma- or newline-separated. Merged with selected focuses.
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Sight / vocabulary words</label>
                <Textarea
                  value={manualVocabulary}
                  onChange={(event) => setManualVocabulary(event.target.value)}
                  placeholder="e.g. the, was, said"
                  rows={3}
                />
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <p className="text-sm text-muted-foreground">
              Optional. Pick existing characters and settings from{" "}
              <span className="font-medium">{selectedWorld?.name ?? "this world"}</span> to feature
              in the story. You can also scaffold new ones below. No images are created here —
              illustrations happen in the editor.
            </p>

            <div className="space-y-4">
              <div className="space-y-3">
                <p className="text-sm font-medium">Characters</p>
                {worldCharacters.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {worldCharacters.map((character) => {
                      const active = characterIds.includes(character.id)
                      return (
                        <ChipToggle
                          key={character.id}
                          active={active}
                          onClick={() =>
                            setCharacterIds((current) =>
                              active
                                ? current.filter((id) => id !== character.id)
                                : [...current, character.id],
                            )
                          }
                        >
                          {character.name}
                        </ChipToggle>
                      )
                    })}
                  </div>
                )}

                {scaffoldedCharacters.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {scaffoldedCharacters.map((char, index) => (
                      <Badge
                        key={index}
                        variant="secondary"
                        className="flex items-center gap-1.5 rounded-full px-3 py-1 font-medium"
                      >
                        {char.name}
                        <button
                          type="button"
                          onClick={() =>
                            setScaffoldedCharacters((curr) => curr.filter((_, i) => i !== index))
                          }
                          className="rounded-full p-0.5 hover:bg-muted"
                        >
                          <Trash2Icon className="size-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="grid gap-3 rounded-xl border bg-muted/20 p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Quick add character
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      placeholder="Name (e.g. Barnaby)"
                      value={newCharName}
                      onChange={(e) => setNewCharName(e.target.value)}
                    />
                    <Input
                      placeholder="Description (e.g. A small fox)"
                      value={newCharDesc}
                      onChange={(e) => setNewCharDesc(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-fit"
                    disabled={!newCharName.trim()}
                    onClick={() => {
                      setScaffoldedCharacters((curr) => [
                        ...curr,
                        { name: newCharName.trim(), description: newCharDesc.trim() },
                      ])
                      setNewCharName("")
                      setNewCharDesc("")
                    }}
                  >
                    <PlusIcon className="mr-2 size-3.5" />
                    Add Character
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium">Settings</p>
                {worldSettings.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {worldSettings.map((setting) => {
                      const active = settingIds.includes(setting.id)
                      return (
                        <ChipToggle
                          key={setting.id}
                          active={active}
                          onClick={() =>
                            setSettingIds((current) =>
                              active
                                ? current.filter((id) => id !== setting.id)
                                : [...current, setting.id],
                            )
                          }
                        >
                          {setting.name}
                        </ChipToggle>
                      )
                    })}
                  </div>
                )}

                {scaffoldedSettings.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {scaffoldedSettings.map((setting, index) => (
                      <Badge
                        key={index}
                        variant="outline"
                        className="flex items-center gap-1.5 rounded-full px-3 py-1 font-medium"
                      >
                        {setting.name}
                        <button
                          type="button"
                          onClick={() =>
                            setScaffoldedSettings((curr) => curr.filter((_, i) => i !== index))
                          }
                          className="rounded-full p-0.5 hover:bg-muted"
                        >
                          <Trash2Icon className="size-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="grid gap-3 rounded-xl border bg-muted/20 p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Quick add setting
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      placeholder="Name (e.g. The Red Barn)"
                      value={newSettingName}
                      onChange={(e) => setNewSettingName(e.target.value)}
                    />
                    <Input
                      placeholder="Description (e.g. A cozy place)"
                      value={newSettingDesc}
                      onChange={(e) => setNewSettingDesc(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-fit"
                    disabled={!newSettingName.trim()}
                    onClick={() => {
                      setScaffoldedSettings((curr) => [
                        ...curr,
                        { name: newSettingName.trim(), description: newSettingDesc.trim() },
                      ])
                      setNewSettingName("")
                      setNewSettingDesc("")
                    }}
                  >
                    <PlusIcon className="mr-2 size-3.5" />
                    Add Setting
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <div className="rounded-xl border bg-background p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Story idea</p>
              <p className="mt-1 text-sm whitespace-pre-wrap">{storyPrompt || "—"}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border bg-background p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">World</p>
                <p className="mt-1 text-sm font-medium">
                  {worldChoice === "__new__"
                    ? `${newWorldName} (new)`
                    : selectedWorld?.name ?? "—"}
                </p>
              </div>
              <div className="rounded-xl border bg-background p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Reading</p>
                <p className="mt-1 text-sm font-medium">
                  {readingLevel} · {targetPageCount} pages
                </p>
              </div>
            </div>
            <div className="rounded-xl border bg-background p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Phonics focus</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ogFocusIds.length === 0 && !manualPhonics.trim() ? (
                  <span className="text-sm text-muted-foreground">None selected</span>
                ) : (
                  <>
                    {ogFocusIds.map((id) => {
                      const entry = ortonGillinghamFocuses.find((focus) => focus.id === id)
                      return entry ? (
                        <Badge key={id} variant="secondary" className="rounded-md">
                          {entry.label}
                        </Badge>
                      ) : null
                    })}
                    {splitFreeText(manualPhonics).map((item) => (
                      <Badge key={`m-${item}`} variant="outline" className="rounded-md">
                        {item}
                      </Badge>
                    ))}
                  </>
                )}
              </div>
            </div>
            {(characterIds.length > 0 ||
              settingIds.length > 0 ||
              scaffoldedCharacters.length > 0 ||
              scaffoldedSettings.length > 0) && (
              <div className="rounded-xl border bg-background p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Cast</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {characterIds.map((id) => {
                    const character = characters.find((entry) => entry.id === id)
                    return character ? (
                      <Badge key={id} variant="secondary" className="rounded-md">
                        {character.name}
                      </Badge>
                    ) : null
                  })}
                  {scaffoldedCharacters.map((char, i) => (
                    <Badge key={`sc-${i}`} variant="secondary" className="rounded-md">
                      {char.name} (new)
                    </Badge>
                  ))}
                  {settingIds.map((id) => {
                    const setting = settings.find((entry) => entry.id === id)
                    return setting ? (
                      <Badge key={id} variant="outline" className="rounded-md">
                        {setting.name}
                      </Badge>
                    ) : null
                  })}
                  {scaffoldedSettings.map((setting, i) => (
                    <Badge key={`ss-${i}`} variant="outline" className="rounded-md">
                      {setting.name} (new)
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {isPending ? (
              <p className="text-sm text-muted-foreground">
                Generating spec → outline → pages… this can take 30–60 seconds.
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0 || isPending}
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          Back
        </Button>
        {step < stepLabels.length - 1 ? (
          <Button
            onClick={() => setStep((current) => current + 1)}
            disabled={!idleStepValid}
          >
            Next
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button onClick={submit} disabled={isPending}>
            <SparklesIcon className="size-4" aria-hidden="true" />
            {isPending ? "Generating…" : "Generate book"}
          </Button>
        )}
      </div>
    </div>
  )
}
