import type { World } from "@/modules/world/types"
import type { Book, Chapter, Draft, Page, Version } from "@/modules/book/types"
import type { Character, Setting } from "@/modules/canon/types"
import type { AssetProject, AssetProjectVersion } from "@/modules/asset/types"
import type { GenerationJob, Illustration } from "@/modules/generation/types"

export type WorkspaceSnapshot = {
  worlds: World[]
  books: Book[]
  drafts: Draft[]
  versions: Version[]
  assetProjects: AssetProject[]
  assetProjectVersions: AssetProjectVersion[]
  chapters: Chapter[]
  pages: Page[]
  characters: Character[]
  settings: Setting[]
  illustrations: Illustration[]
  generationJobs: GenerationJob[]
}

export type BookWorkspaceView = WorkspaceSnapshot & {
  selectedBookId: string
  selectedBook?: Book
  selectedDraft?: Draft
  selectedWorldId: string
  selectedWorld?: World
}
