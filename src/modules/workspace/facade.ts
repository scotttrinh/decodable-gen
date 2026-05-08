import type { PersistenceAdapter } from "@/data/adapters/types"

import type { World } from "@/modules/world/types"
import type { Book, Chapter, Draft, Page, Version, BookSnapshot } from "@/modules/book/types"
import type { Character, Setting } from "@/modules/canon/types"
import type { AssetProject, AssetProjectVersion } from "@/modules/asset/types"
import type { GenerationJob, Illustration } from "@/modules/generation/types"

import {
  createWorldRepository,
  type WorldRepository,
} from "@/modules/world/repository"
import {
  createBookRepository,
  createChapterRepository,
  createDraftRepository,
  createPageRepository,
  createVersionRepository,
  type BookRepository,
  type ChapterRepository,
  type DraftRepository,
  type PageRepository,
  type VersionRepository,
} from "@/modules/book/repository"
import {
  createCharacterRepository,
  createSettingRepository,
  type CharacterRepository,
  type SettingRepository,
} from "@/modules/canon/repository"
import {
  createAssetProjectRepository,
  createAssetProjectVersionRepository,
  type AssetProjectRepository,
  type AssetProjectVersionRepository,
} from "@/modules/asset/repository"
import {
  createGenerationJobRepository,
  createIllustrationRepository,
  type GenerationJobRepository,
  type IllustrationRepository,
} from "@/modules/generation/repository"

import type { BookWorkspaceView, WorkspaceSnapshot } from "@/modules/workspace/types"
import { seedWorkspace } from "@/modules/workspace/seed"

export interface Workspace {
  worlds: WorldRepository
  books: BookRepository
  drafts: DraftRepository
  versions: VersionRepository
  chapters: ChapterRepository
  pages: PageRepository
  characters: CharacterRepository
  settings: SettingRepository
  assetProjects: AssetProjectRepository
  assetProjectVersions: AssetProjectVersionRepository
  illustrations: IllustrationRepository
  generationJobs: GenerationJobRepository
  ensureSeeded(): void
  snapshot(): WorkspaceSnapshot
  view(selectedBookId?: string): BookWorkspaceView
  bookSnapshot(bookId: string): BookSnapshot | undefined
  assetProjectSnapshot(assetProjectId: string): { project: AssetProject } | undefined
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

export function createWorkspace(adapter: PersistenceAdapter): Workspace {
  const repos = {
    worlds: createWorldRepository(adapter),
    books: createBookRepository(adapter),
    drafts: createDraftRepository(adapter),
    versions: createVersionRepository(adapter),
    chapters: createChapterRepository(adapter),
    pages: createPageRepository(adapter),
    characters: createCharacterRepository(adapter),
    settings: createSettingRepository(adapter),
    assetProjects: createAssetProjectRepository(adapter),
    assetProjectVersions: createAssetProjectVersionRepository(adapter),
    illustrations: createIllustrationRepository(adapter),
    generationJobs: createGenerationJobRepository(adapter),
  }

  function ensureSeeded() {
    adapter.ensureSeeded(() => seedWorkspace(workspace))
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
      assetProjects: repos.assetProjects.findAll(),
      assetProjectVersions: repos.assetProjectVersions.findAll(),
      chapters: repos.chapters.findAll(),
      pages: repos.pages.findAll(),
      characters: repos.characters.findAll(),
      settings: repos.settings.findAll(),
      illustrations: repos.illustrations.findAll(),
      generationJobs: repos.generationJobs.findAll(),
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

  function bookSnapshot(bookId: string): BookSnapshot | undefined {
    const book = repos.books.find(bookId)
    if (!book) return undefined
    const draft = repos.drafts.find(book.activeDraftId)
    if (!draft) return undefined
    const world = repos.worlds.find(book.worldId)
    if (!world) return undefined

    return {
      world,
      book,
      draft,
      chapters: repos.chapters.findAll().filter((chapter: Chapter) => chapter.bookId === bookId),
      pages: repos.pages.findAll().filter((page: Page) => page.bookId === bookId),
      characters: repos.characters
        .findAll()
        .filter((character: Character) => character.bookId === bookId),
      settings: repos.settings.findAll().filter((setting: Setting) => setting.bookId === bookId),
    }
  }

  function assetProjectSnapshot(assetProjectId: string) {
    const project = repos.assetProjects.find(assetProjectId)
    if (!project) return undefined
    return { project }
  }

  const workspace: Workspace = {
    ...repos,
    ensureSeeded,
    snapshot,
    view,
    bookSnapshot,
    assetProjectSnapshot,
  }

  return workspace
}

// Re-export per-entity types for ergonomic imports.
export type {
  World,
  Book,
  Draft,
  Chapter,
  Page,
  Version,
  Character,
  Setting,
  AssetProject,
  AssetProjectVersion,
  GenerationJob,
  Illustration,
}
