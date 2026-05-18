import type { Page } from "@/modules/book/types"
import type { Illustration } from "@/modules/generation/types"

type PageIllustrationPage = Pick<Page, "id" | "order" | "title" | "selectedIllustrationId">

export function resolvePageIllustration(page: PageIllustrationPage, illustrations: Illustration[]) {
  const pageIllustrations = illustrations
    .filter((illustration) => illustration.pageId === page.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  if (page.selectedIllustrationId) {
    const selected = pageIllustrations.find((illustration) => illustration.id === page.selectedIllustrationId)
    if (selected) return selected
  }

  return pageIllustrations[0]
}

export function getPageIllustrationAltText(
  page: Pick<Page, "order" | "title">,
  illustration?: Pick<Illustration, "prompt">,
) {
  const base = `Page ${page.order}: ${page.title}`
  if (!illustration) return `${base}. No illustration selected.`
  if (illustration.prompt.trim()) {
    return `${base}. ${illustration.prompt}`
  }
  return `${base}. Selected illustration.`
}
