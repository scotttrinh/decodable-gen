import {
  defaultExportFormats,
  type Book,
  type BookSnapshot,
  type Draft,
  type Page,
  type Version,
} from "@/modules/book/types"
import { getPrimaryWorldId } from "@/modules/world/service"
import type { Workspace } from "@/modules/workspace/facade"

function makeSlug(value: string) {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `book-${crypto.randomUUID().slice(0, 8)}`
  )
}

function getNow() {
  return new Date().toISOString()
}

export function createBook(
  workspace: Workspace,
  input?: {
    title?: string
    subtitle?: string
    summary?: string
    readingLevel?: Book["readingLevel"]
    phonicsFocus?: string[]
    vocabularyFocus?: string[]
    targetPageCount?: number
    worldId?: string
  },
): Book {
  workspace.ensureSeeded()
  const now = getNow()
  const worldId = input?.worldId ?? getPrimaryWorldId(workspace)
  const title = input?.title?.trim() || "Untitled Book"
  const subtitle = input?.subtitle?.trim() || "New decodable story"
  const summary = input?.summary?.trim() || "Draft the structure, pages, and reusable assets here."
  const draftId = `draft-${crypto.randomUUID()}`
  const book: Book = {
    id: `book-${crypto.randomUUID()}`,
    worldId,
    slug: makeSlug(title),
    title,
    subtitle,
    summary,
    readingLevel: input?.readingLevel ?? "level-1",
    phonicsFocus: input?.phonicsFocus ?? [],
    vocabularyFocus: input?.vocabularyFocus ?? [],
    targetPageCount: input?.targetPageCount ?? 6,
    activeDraftId: draftId,
    latestVersionId: undefined,
    status: "draft",
    createdAt: now,
    updatedAt: now,
  }
  const draft: Draft = {
    id: draftId,
    bookId: book.id,
    outline: [],
    pageOrder: [],
    illustrationNotes: [],
    exportFormats: defaultExportFormats,
    notes: "",
    updatedAt: now,
  }
  workspace.books.upsert(book)
  workspace.drafts.upsert(draft)
  return book
}

export function updateBook(
  workspace: Workspace,
  bookId: string,
  updater: (book: Book, snapshot: BookSnapshot) => Book,
): Book {
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  return workspace.books.upsert(updater(snapshot.book, snapshot))
}

export function updateBookDraft(
  workspace: Workspace,
  bookId: string,
  updater: (draft: Draft, snapshot: BookSnapshot) => Draft,
): Draft {
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  return workspace.drafts.upsert(updater(snapshot.draft, snapshot))
}

export function updateBookTitle(
  workspace: Workspace,
  bookId: string,
  title: string,
  subtitle: string,
  summary: string,
) {
  return updateBook(workspace, bookId, (book) => ({
    ...book,
    title,
    subtitle,
    summary,
    updatedAt: getNow(),
  }))
}

export function updateReadingMetadata(
  workspace: Workspace,
  bookId: string,
  readingLevel: Book["readingLevel"],
  phonicsFocus: string[],
  vocabularyFocus: string[],
  targetPageCount: number,
) {
  return updateBook(workspace, bookId, (book) => ({
    ...book,
    readingLevel,
    phonicsFocus,
    vocabularyFocus,
    targetPageCount,
    updatedAt: getNow(),
  }))
}

export function updateDraftNotes(
  workspace: Workspace,
  bookId: string,
  notes: string,
  outline: string[],
  illustrationNotes: string[],
  exportFormats: Draft["exportFormats"],
) {
  return updateBookDraft(workspace, bookId, (draft) => ({
    ...draft,
    notes,
    outline,
    illustrationNotes,
    exportFormats,
    updatedAt: getNow(),
  }))
}

export function updatePage(
  workspace: Workspace,
  bookId: string,
  pageId: string,
  patch: Partial<Page>,
) {
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const page = snapshot.pages.find((entry) => entry.id === pageId)
  if (!page) throw new Error(`Page ${pageId} not found`)
  return workspace.pages.upsert({
    ...page,
    ...patch,
    updatedAt: getNow(),
  })
}

export function selectPageIllustration(
  workspace: Workspace,
  bookId: string,
  pageId: string,
  illustrationId: string,
) {
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const page = snapshot.pages.find((entry) => entry.id === pageId)
  if (!page) throw new Error(`Page ${pageId} not found`)

  const illustration = workspace.illustrations.find(illustrationId)
  if (!illustration || illustration.pageId !== pageId || illustration.bookId !== bookId) {
    throw new Error(`Illustration ${illustrationId} not found for page ${pageId}`)
  }

  return updatePage(workspace, bookId, pageId, {
    selectedIllustrationId: illustration.id,
  })
}

export function saveBookSnapshot(workspace: Workspace, snapshot: BookSnapshot) {
  const nextPageOrder = snapshot.pages.map((page) => page.id)
  const currentPages = workspace.pages.findAll().filter((page) => page.bookId === snapshot.book.id)
  const nextPageIds = new Set(nextPageOrder)
  const pageOrderUpdatedAt =
    snapshot.draft.pageOrder.length === nextPageOrder.length &&
    snapshot.draft.pageOrder.every((pageId, index) => pageId === nextPageOrder[index])
      ? snapshot.draft.updatedAt
      : getNow()
  for (const page of currentPages) {
    if (!nextPageIds.has(page.id)) {
      workspace.pages.delete(page.id)
    }
  }
  workspace.worlds.upsert(snapshot.world)
  workspace.books.upsert(snapshot.book)
  workspace.drafts.upsert({
    ...snapshot.draft,
    pageOrder: nextPageOrder,
    updatedAt: pageOrderUpdatedAt,
  })
  for (const page of snapshot.pages) workspace.pages.upsert(page)
  for (const character of snapshot.characters) workspace.characters.upsert(character)
  for (const setting of snapshot.settings) workspace.settings.upsert(setting)
  for (const imageGeneration of snapshot.imageGenerations) workspace.imageGenerations.upsert(imageGeneration)
  return {
    ...snapshot,
    draft: {
      ...snapshot.draft,
      pageOrder: nextPageOrder,
      updatedAt: pageOrderUpdatedAt,
    },
  }
}

export function createVersionFromDraft(
  workspace: Workspace,
  bookId: string,
  label: string,
): Version {
  const snapshot = workspace.bookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const now = getNow()
  const version: Version = {
    id: `version-${crypto.randomUUID()}`,
    bookId,
    label,
    locked: false,
    sourceDraftId: snapshot.draft.id,
    snapshot,
    createdAt: now,
    updatedAt: now,
  }
  workspace.generationJobs.upsert({
    id: `job-${crypto.randomUUID()}`,
    kind: "finalize",
    subject: { type: "book", id: bookId },
    bookId,
    step: "finalize",
    model: "system/version",
    prompt: `Create release candidate version: ${label}`,
    parameters: {},
    output: { versionId: version.id },
    status: "complete",
    createdAt: now,
    updatedAt: now,
  })
  workspace.books.upsert({
    ...snapshot.book,
    latestVersionId: version.id,
    status: "published",
    updatedAt: now,
  })
  workspace.versions.upsert(version)
  return version
}

export function restoreVersion(workspace: Workspace, versionId: string): Draft {
  const version = workspace.versions.find(versionId)
  if (!version) throw new Error(`Version ${versionId} not found`)
  const now = getNow()
  const restoredDraft: Draft = {
    ...version.snapshot.draft,
    id: `draft-${crypto.randomUUID()}`,
    updatedAt: now,
  }
  workspace.drafts.upsert(restoredDraft)
  workspace.books.upsert({
    ...version.snapshot.book,
    activeDraftId: restoredDraft.id,
    latestVersionId: version.id,
    status: "draft",
    updatedAt: now,
  })
  return restoredDraft
}

export function lockVersion(workspace: Workspace, versionId: string, locked: boolean): Version {
  const version = workspace.versions.find(versionId)
  if (!version) throw new Error(`Version ${versionId} not found`)
  return workspace.versions.upsert({
    ...version,
    locked,
    updatedAt: getNow(),
  })
}
