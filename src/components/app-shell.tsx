"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookTextIcon, Layers3Icon, PaletteIcon, SparklesIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const navigation = [
  {
    href: "/worlds",
    label: "Worlds",
    description: "Shared canon and reference sheets",
    icon: Layers3Icon,
  },
  {
    href: "/books",
    label: "Books",
    description: "Browse and edit stories",
    icon: BookTextIcon,
  },
  {
    href: "/styles",
    label: "Styles",
    description: "Manage illustration style presets",
    icon: PaletteIcon,
  },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="border-b border-sidebar-border bg-sidebar/80 backdrop-blur lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col gap-6 p-4 sm:p-5">
          <div className="rounded-3xl border border-sidebar-border bg-background/70 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <SparklesIcon className="size-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Decodable Gen</p>
                <h1 className="text-lg font-semibold tracking-tight">Workspace</h1>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Draft worlds, publish books, and keep reusable canon aligned across every workflow.
            </p>
          </div>

          <nav className="grid gap-2">
            {navigation.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`)
              const Icon = item.icon

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group rounded-2xl border px-4 py-3 transition-colors",
                    isActive
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-sidebar-border bg-background/70 hover:bg-muted/60",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-medium">{item.label}</p>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                </Link>
              )
            })}
          </nav>

          <div className="mt-auto rounded-3xl border border-sidebar-border bg-background/70 p-4 text-sm shadow-sm">
            <p className="font-medium">Workflow</p>
            <p className="mt-2 text-muted-foreground">
              Publish a draft to freeze a version. Subsequent edits stay in the working copy until the next publish.
            </p>
          </div>
        </div>
      </aside>

      <div className="min-w-0">{children}</div>
    </div>
  )
}
