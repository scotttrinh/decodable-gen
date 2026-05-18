import type { PersistenceAdapter } from "@/data/adapters/types"

import type { World } from "@/modules/world/types"
import type { Book, Draft, Page, Version } from "@/modules/book/types"
import type { Character, ImageGeneration, Setting } from "@/modules/canon/types"
import type { GenerationJob, Illustration } from "@/modules/generation/types"
import type { Style } from "@/modules/style/types"
import type { CreationCommand, CreationEvent } from "@/modules/creation/types"

import {
  createWorldRepository,
  type WorldRepository,
} from "@/modules/world/repository"
import {
  createBookRepository,
  createDraftRepository,
  createPageRepository,
  createVersionRepository,
  type BookRepository,
  type DraftRepository,
  type PageRepository,
  type VersionRepository,
} from "@/modules/book/repository"
import {
  createCharacterRepository,
  createImageGenerationRepository,
  createSettingRepository,
  type CharacterRepository,
  type ImageGenerationRepository,
  type SettingRepository,
} from "@/modules/canon/repository"
import {
  createGenerationJobRepository,
  createIllustrationRepository,
  type GenerationJobRepository,
  type IllustrationRepository,
} from "@/modules/generation/repository"
import {
  createStyleRepository,
  type StyleRepository,
} from "@/modules/style/repository"
import {
  createCreationCommandRepository,
  createCreationEventRepository,
  type CreationCommandRepository,
  type CreationEventRepository,
} from "@/modules/creation/repository"

import type { BookWorkspaceView, WorkspaceSnapshot } from "@/modules/workspace/types"
import { seedWorkspace } from "@/modules/workspace/seed"
import { validateBookDecodability } from "@/modules/decodability/service"
import type { ValidatedBookSnapshot } from "@/modules/decodability/types"

export interface Workspace {
  worlds: WorldRepository
  books: BookRepository
  drafts: DraftRepository
  versions: VersionRepository
  pages: PageRepository
  characters: CharacterRepository
  settings: SettingRepository
  imageGenerations: ImageGenerationRepository
  illustrations: IllustrationRepository
  generationJobs: GenerationJobRepository
  creationCommands: CreationCommandRepository
  creationEvents: CreationEventRepository
  styles: StyleRepository
  ensureSeeded(force?: boolean): void
  snapshot(): WorkspaceSnapshot
  view(selectedBookId?: string): BookWorkspaceView
  bookSnapshot(bookId: string): ValidatedBookSnapshot | undefined
}

function defaultWorld(id: string): World {
  const now = new Date().toISOString()
  return {
    id,
    name: "World",
    description: "",
    createdAt: now,
    updatedAt: now,
  }
}

function orderPagesForBook(draft: Draft, pages: Page[]) {
  const byId = new Map(pages.map((page) => [page.id, page]))
  const ordered: Page[] = []
  for (const pageId of draft.pageOrder) {
    const page = byId.get(pageId)
    if (page) ordered.push(page)
  }
  for (const page of pages) {
    if (!draft.pageOrder.includes(page.id)) ordered.push(page)
  }
  return ordered
}

export function createWorkspace(adapter: PersistenceAdapter): Workspace {
  const repos = {
    worlds: createWorldRepository(adapter),
    books: createBookRepository(adapter),
    drafts: createDraftRepository(adapter),
    versions: createVersionRepository(adapter),
    pages: createPageRepository(adapter),
    characters: createCharacterRepository(adapter),
    settings: createSettingRepository(adapter),
    imageGenerations: createImageGenerationRepository(adapter),
    illustrations: createIllustrationRepository(adapter),
    generationJobs: createGenerationJobRepository(adapter),
    creationCommands: createCreationCommandRepository(adapter),
    creationEvents: createCreationEventRepository(adapter),
    styles: createStyleRepository(adapter),
  }

  function ensureSeeded(force = false) {
    adapter.ensureSeeded(() => seedWorkspace(workspace), force)
  }

  function snapshot(): WorkspaceSnapshot {
    ensureSeeded()
    const worlds = repos.worlds.findAll()
    const ensuredWorlds: World[] =
      worlds.length > 0 ? worlds : [defaultWorld("world-default")]
    return {
      worlds: ensuredWorlds,
      books: repos.books.findAll(),
      drafts: repos.drafts.findAll(),
      versions: repos.versions.findAll(),
      pages: repos.pages.findAll(),
      characters: repos.characters.findAll(),
      settings: repos.settings.findAll(),
      imageGenerations: repos.imageGenerations.findAll(),
      illustrations: repos.illustrations.findAll(),
      generationJobs: repos.generationJobs.findAll(),
      creationCommands: repos.creationCommands.findAll(),
      creationEvents: repos.creationEvents.findAll(),
      styles: repos.styles.findAll(),
    }
  }

  function view(selectedBookId?: string): BookWorkspaceView {
    const data = snapshot()
    const selectedBook =
      data.books.find((book: Book) => book.id === selectedBookId) ?? data.books[0]
    const selectedWorld =
      data.worlds.find((world: World) => world.id === selectedBook?.worldId) ?? data.worlds[0]
    const selectedDraft = selectedBook
      ? data.drafts.find((draft: Draft) => draft.id === selectedBook.activeDraftId)
      : undefined

    return {
      ...data,
      selectedBookId: selectedBook?.id ?? "",
      selectedBook,
      selectedDraft,
      selectedWorldId: selectedWorld?.id ?? "",
      selectedWorld,
    }
  }

  function bookSnapshot(bookId: string): ValidatedBookSnapshot | undefined {
    const book = repos.books.find(bookId)
    if (!book) return undefined
    const draft = repos.drafts.find(book.activeDraftId)
    if (!draft) return undefined
    const world = repos.worlds.find(book.worldId)
    if (!world) return undefined

    const snapshot = {
      world,
      book,
      draft,
      pages: orderPagesForBook(
        draft,
        repos.pages.findAll().filter((page: Page) => page.bookId === bookId),
      ),
      characters: repos.characters.findAll().filter((character: Character) => character.worldId === world.id),
      settings: repos.settings.findAll().filter((setting: Setting) => setting.worldId === world.id),
      imageGenerations: repos.imageGenerations
        .findAll()
        .filter((imageGeneration: ImageGeneration) => imageGeneration.worldId === world.id),
    }
    return {
      ...snapshot,
      decodability: validateBookDecodability(snapshot),
    }
  }

  const workspace: Workspace = {
    ...repos,
    ensureSeeded,
    snapshot,
    view,
    bookSnapshot,
  }

  return workspace
}

// Re-export per-entity types for ergonomic imports.
export type {
  World,
  Book,
  Draft,
  Page,
  Version,
  Character,
  ImageGeneration,
  Setting,
  GenerationJob,
  Illustration,
  Style,
  CreationCommand,
  CreationEvent,
}
