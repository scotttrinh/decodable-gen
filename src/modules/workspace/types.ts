import type { World } from "@/modules/world/types"
import type { Book, Draft, Page, Version } from "@/modules/book/types"
import type { Character, ImageGeneration, Setting } from "@/modules/canon/types"
import type { GenerationJob, Illustration } from "@/modules/generation/types"
import type { Style } from "@/modules/style/types"
import type { CreationCommand, CreationEvent } from "@/modules/creation/types"

export type WorkspaceSnapshot = {
  worlds: World[]
  books: Book[]
  drafts: Draft[]
  versions: Version[]
  pages: Page[]
  characters: Character[]
  settings: Setting[]
  imageGenerations: ImageGeneration[]
  illustrations: Illustration[]
  generationJobs: GenerationJob[]
  creationCommands: CreationCommand[]
  creationEvents: CreationEvent[]
  styles: Style[]
}

export type BookWorkspaceView = WorkspaceSnapshot & {
  selectedBookId: string
  selectedBook?: Book
  selectedDraft?: Draft
  selectedWorldId: string
  selectedWorld?: World
}
