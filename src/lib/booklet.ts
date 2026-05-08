import type { Page } from "@/modules/book/types"

export type BookletPage = {
  id: string
  title: string
  text: string
  chapterId: string
  order: number
  isBlank: boolean
}

export type BookletSpread = {
  left: BookletPage
  right: BookletPage
}

function createBlankPage(order: number): BookletPage {
  return {
    id: `blank-${order}`,
    title: "Blank",
    text: "",
    chapterId: "blank",
    order,
    isBlank: true,
  }
}

export function getBookletPageOrder(pages: Page[]) {
  const ordered = [...pages].sort((a, b) => a.order - b.order)
  const bookletPages = ordered.map((page) => ({
    id: page.id,
    title: page.title,
    text: page.text,
    chapterId: page.chapterId,
    order: page.order,
    isBlank: false,
  }))

  while (bookletPages.length % 4 !== 0) {
    bookletPages.push(createBlankPage(bookletPages.length + 1))
  }

  const spreads: BookletSpread[] = []
  const total = bookletPages.length
  for (let i = 0; i < total / 2; i += 1) {
    const leftIndex = i % 2 === 0 ? total - 1 - i : i
    const rightIndex = i % 2 === 0 ? i : total - 1 - i

    spreads.push({
      left: bookletPages[leftIndex],
      right: bookletPages[rightIndex],
    })
  }

  return spreads
}

export function getReadingOrderPages(pages: Page[]) {
  return [...pages].sort((a, b) => a.order - b.order)
}

