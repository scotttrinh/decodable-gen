import type { Book, Draft } from "@/modules/book/types"

export type BookStudioFormState = {
  title: string
  subtitle: string
  summary: string
  readingLevel: Book["readingLevel"]
  phonicsFocus: string
  vocabularyFocus: string
  targetPageCount: number
  notes: string
  outline: string
  illustrationNotes: string
}

export function createBookStudioFormState(book?: Book, draft?: Draft): BookStudioFormState {
  return {
    title: book?.title ?? "",
    subtitle: book?.subtitle ?? "",
    summary: book?.summary ?? "",
    readingLevel: book?.readingLevel ?? "level-1",
    phonicsFocus: book?.phonicsFocus.join(", ") ?? "",
    vocabularyFocus: book?.vocabularyFocus.join(", ") ?? "",
    targetPageCount: book?.targetPageCount ?? 6,
    notes: draft?.notes ?? "",
    outline: draft?.outline.join("\n") ?? "",
    illustrationNotes: draft?.illustrationNotes.join("\n") ?? "",
  }
}

export function createBookStudioDraftPanelKey(book: Book, draft?: Draft): string {
  return `${book.id}:${draft?.id ?? "no-draft"}`
}
