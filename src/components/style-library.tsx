"use client"

import * as React from "react"
import Image from "next/image"
import { PaletteIcon, PlusIcon, SaveIcon } from "lucide-react"
import { toast } from "sonner"

import { createStyleAction, saveStyleAction } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { WorkspaceSnapshot } from "@/modules/workspace/types"
import type { Style } from "@/modules/style/types"

type StyleLibraryProps = {
  workspace: WorkspaceSnapshot
}

type StyleFormState = {
  styleId?: string
  name: string
  description: string
  promptSnippet: string
  imageUrl: string
}

function emptyFormState(): StyleFormState {
  return {
    name: "",
    description: "",
    promptSnippet: "",
    imageUrl: "",
  }
}

export function StyleLibrary({ workspace }: StyleLibraryProps) {
  const [isPending, startTransition] = React.useTransition()
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)
  const [formState, setFormState] = React.useState<StyleFormState>(emptyFormState())

  const openCreateDialog = () => {
    setFormState(emptyFormState())
    setIsDialogOpen(true)
  }

  const openEditDialog = (style: Style) => {
    setFormState({
      styleId: style.id,
      name: style.name,
      description: style.description,
      promptSnippet: style.promptSnippet,
      imageUrl: style.imageUrl ?? "",
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = () => {
    startTransition(async () => {
      try {
        if (formState.styleId) {
          await saveStyleAction(formState)
          toast.success("Style updated")
        } else {
          await createStyleAction(formState)
          toast.success("Style created")
        }
        setIsDialogOpen(false)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to save style")
      }
    })
  }

  return (
    <div className="flex flex-col gap-8 p-6 lg:p-10">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Styles</h2>
          <p className="text-muted-foreground">
            Manage reusable illustration style presets for your stories.
          </p>
        </div>
        <Button className="rounded-2xl shadow-sm" onClick={openCreateDialog}>
          <PlusIcon className="mr-2 size-4" />
          New Style
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {workspace.styles.map((style) => (
          <button
            key={style.id}
            onClick={() => openEditDialog(style)}
            className="group flex flex-col overflow-hidden rounded-3xl border bg-card text-left transition-all hover:border-primary/50 hover:shadow-md"
          >
            <div className="aspect-[4/3] w-full bg-muted/30 p-8 flex items-center justify-center border-b group-hover:bg-muted/50 transition-colors">
              {style.imageUrl ? (
                <div className="relative size-full">
                  <Image
                    src={style.imageUrl}
                    alt={style.name}
                    fill
                    unoptimized
                    sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
              ) : (
                <PaletteIcon className="size-12 text-muted-foreground/40" />
              )}
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h3 className="font-semibold group-hover:text-primary transition-colors">
                {style.name}
              </h3>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                {style.description}
              </p>
              <div className="mt-auto pt-4 flex items-center gap-2">
                <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/60">
                  Prompt Snippet
                </div>
                <div className="h-px flex-1 bg-border" />
              </div>
              <p className="mt-2 line-clamp-2 text-xs italic text-muted-foreground/80">
                &quot;{style.promptSnippet}&quot;
              </p>
            </div>
          </button>
        ))}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{formState.styleId ? "Edit Style" : "New Style"}</DialogTitle>
            <DialogDescription>
              Define the visual aesthetic for character and setting generation.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Name
              <Input
                value={formState.name}
                onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                placeholder="e.g. Soft Gouache"
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Description
              <Input
                value={formState.description}
                onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                placeholder="Short description of the style..."
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Prompt Snippet
              <Textarea
                value={formState.promptSnippet}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, promptSnippet: e.target.value }))
                }
                placeholder="The technical prompt terms for this style..."
                rows={4}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Reference Image URL (Optional)
              <Input
                value={formState.imageUrl}
                onChange={(e) => setFormState((s) => ({ ...s, imageUrl: e.target.value }))}
                placeholder="https://..."
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isPending}>
              {isPending && <PaletteIcon className="mr-2 size-4 animate-spin" />}
              <SaveIcon className="mr-2 size-4" />
              {formState.styleId ? "Save Changes" : "Create Style"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
