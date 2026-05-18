"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeftIcon, SparklesIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { acceptWorldPlanAction, generateWorldPlanAction } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { WorldPlan } from "@/modules/creation/types"

type Density = "light" | "balanced" | "rich"

function updateArrayItem<T>(items: T[], index: number, updater: (item: T) => T) {
  return items.map((item, itemIndex) => (itemIndex === index ? updater(item) : item))
}

export function WorldForge() {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()
  const [prompt, setPrompt] = React.useState("")
  const [workingName, setWorkingName] = React.useState("")
  const [density, setDensity] = React.useState<Density>("balanced")
  const [plan, setPlan] = React.useState<WorldPlan | undefined>()
  const [acceptedCharacterIds, setAcceptedCharacterIds] = React.useState<string[]>([])
  const [acceptedSettingIds, setAcceptedSettingIds] = React.useState<string[]>([])

  const generate = () => {
    startTransition(async () => {
      try {
        const result = await generateWorldPlanAction({
          prompt: prompt.trim(),
          workingName: workingName.trim() || undefined,
          density,
        })
        setPlan(result)
        setAcceptedCharacterIds(result.characters.map((character) => character.id))
        setAcceptedSettingIds(result.settings.map((setting) => setting.id))
        toast.success("World plan ready")
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "World plan generation failed")
      }
    })
  }

  const accept = () => {
    if (!plan) return
    startTransition(async () => {
      try {
        const result = await acceptWorldPlanAction({
          plan,
          acceptedCharacterIds,
          acceptedSettingIds,
        })
        toast.success("World created")
        router.push(`/worlds/${result.worldId}`)
        router.refresh()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "World creation failed")
      }
    })
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
      <header className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <SparklesIcon className="size-3.5" aria-hidden="true" />
              World Forge
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">Create a reusable world plan</h1>
          </div>
          <Link
            href="/worlds"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium hover:bg-muted/60"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            Worlds
          </Link>
        </div>
      </header>

      <section className="mt-5 grid gap-4 rounded-2xl border bg-card p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="space-y-2">
            <label className="text-sm font-medium">World prompt</label>
            <Textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={5}
              placeholder="A cozy clockwork harbor where animals solve small mysteries..."
            />
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Working name</label>
              <Input value={workingName} onChange={(event) => setWorkingName(event.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Canon density</label>
              <Select value={density} onValueChange={(value) => value && setDensity(value as Density)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="balanced">Balanced</SelectItem>
                  <SelectItem value="rich">Rich</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={generate} disabled={isPending || !prompt.trim()} className="w-full rounded-md">
              <SparklesIcon className="size-4" aria-hidden="true" />
              {isPending && !plan ? "Generating..." : "Generate plan"}
            </Button>
          </div>
        </div>
      </section>

      {plan ? (
        <section className="mt-5 space-y-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Name</label>
                <Input value={plan.world.name} onChange={(event) => setPlan({ ...plan, world: { ...plan.world, name: event.target.value } })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Tagline</label>
                <Input value={plan.world.tagline ?? ""} onChange={(event) => setPlan({ ...plan, world: { ...plan.world, tagline: event.target.value } })} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium">Description</label>
                <Textarea value={plan.world.description} onChange={(event) => setPlan({ ...plan, world: { ...plan.world, description: event.target.value } })} rows={3} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Style guide</label>
                <Textarea value={plan.world.styleGuide ?? ""} onChange={(event) => setPlan({ ...plan, world: { ...plan.world, styleGuide: event.target.value } })} rows={5} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Canon notes</label>
                <Textarea value={plan.world.canonNotes ?? ""} onChange={(event) => setPlan({ ...plan, world: { ...plan.world, canonNotes: event.target.value } })} rows={5} />
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Characters</h2>
              {plan.characters.map((character, index) => {
                const accepted = acceptedCharacterIds.includes(character.id)
                return (
                  <article key={character.id} className={accepted ? "rounded-lg border bg-card p-4" : "rounded-lg border bg-muted/40 p-4 opacity-70"}>
                    <div className="flex items-center justify-between gap-3">
                      <Input
                        value={character.name}
                        onChange={(event) => setPlan({ ...plan, characters: updateArrayItem(plan.characters, index, (item) => ({ ...item, name: event.target.value })) })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setAcceptedCharacterIds((current) => accepted ? current.filter((id) => id !== character.id) : [...current, character.id])}
                        aria-label={accepted ? "Remove character" : "Restore character"}
                      >
                        <Trash2Icon className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <Textarea className="mt-3" rows={3} value={character.description} onChange={(event) => setPlan({ ...plan, characters: updateArrayItem(plan.characters, index, (item) => ({ ...item, description: event.target.value })) })} />
                    <Textarea className="mt-3" rows={3} value={character.visualNotes} onChange={(event) => setPlan({ ...plan, characters: updateArrayItem(plan.characters, index, (item) => ({ ...item, visualNotes: event.target.value })) })} />
                  </article>
                )
              })}
            </div>

            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Settings</h2>
              {plan.settings.map((setting, index) => {
                const accepted = acceptedSettingIds.includes(setting.id)
                return (
                  <article key={setting.id} className={accepted ? "rounded-lg border bg-card p-4" : "rounded-lg border bg-muted/40 p-4 opacity-70"}>
                    <div className="flex items-center justify-between gap-3">
                      <Input
                        value={setting.name}
                        onChange={(event) => setPlan({ ...plan, settings: updateArrayItem(plan.settings, index, (item) => ({ ...item, name: event.target.value })) })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setAcceptedSettingIds((current) => accepted ? current.filter((id) => id !== setting.id) : [...current, setting.id])}
                        aria-label={accepted ? "Remove setting" : "Restore setting"}
                      >
                        <Trash2Icon className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <Textarea className="mt-3" rows={3} value={setting.description} onChange={(event) => setPlan({ ...plan, settings: updateArrayItem(plan.settings, index, (item) => ({ ...item, description: event.target.value })) })} />
                    <Textarea className="mt-3" rows={3} value={setting.sensoryNotes} onChange={(event) => setPlan({ ...plan, settings: updateArrayItem(plan.settings, index, (item) => ({ ...item, sensoryNotes: event.target.value })) })} />
                  </article>
                )
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={accept} disabled={isPending} className="rounded-md">
              {isPending ? "Creating..." : "Accept and create world"}
            </Button>
          </div>
        </section>
      ) : null}
    </main>
  )
}
