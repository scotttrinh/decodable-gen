import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  assetProjectSchema,
  assetProjectVersionSchema,
  type AssetProject,
  type AssetProjectVersion,
  composeAssetPrompt,
  createAssetProjectVersionSnapshot,
  createAssetProject,
} from "@/lib/asset-project"
import {
  bookSchema,
  defaultExportFormats,
  chapterSchema,
  characterSchema,
  draftSchema,
  generationJobSchema,
  illustrationSchema,
  pageSchema,
  settingSchema,
  type Book,
  type BookSnapshot,
  type BookWorkspace,
  type Chapter,
  type Character,
  type Draft,
  type GenerationJob,
  type Illustration,
  type Page,
  type Setting,
  type Version,
  type Workspace,
  versionSchema,
} from "@/lib/book-types"

type EntityType =
  | "book"
  | "draft"
  | "version"
  | "assetProject"
  | "assetProjectVersion"
  | "chapter"
  | "page"
  | "character"
  | "setting"
  | "illustration"
  | "generationJob"

type JsonlRecord = {
  entityType: EntityType
  entityId: string
  revision: number
  timestamp: string
  payload: unknown
}

type StoreIndex = {
  updatedAt: string
  latestByEntityKey: Record<string, number>
  entityIdsByType: Record<EntityType, string[]>
}

const entityTypes: EntityType[] = [
  "book",
  "draft",
  "version",
  "assetProject",
  "assetProjectVersion",
  "chapter",
  "page",
  "character",
  "setting",
  "illustration",
  "generationJob",
]

const DATA_DIR = join(process.cwd(), ".data")
const RECORDS_PATH = join(DATA_DIR, "records.jsonl")
const INDEX_PATH = join(DATA_DIR, "index.json")

const emptyIndex = (): StoreIndex => ({
  updatedAt: new Date().toISOString(),
  latestByEntityKey: {},
  entityIdsByType: Object.fromEntries(entityTypes.map((entityType) => [entityType, []])) as unknown as Record<
    EntityType,
    string[]
  >,
})

function normalizeIndex(index: Partial<StoreIndex>): StoreIndex {
  const entityIdsByType = Object.fromEntries(
    entityTypes.map((entityType) => [
      entityType,
      Array.isArray(index.entityIdsByType?.[entityType]) ? index.entityIdsByType[entityType] : [],
    ]),
  ) as unknown as Record<EntityType, string[]>

  return {
    updatedAt: typeof index.updatedAt === "string" ? index.updatedAt : new Date().toISOString(),
    latestByEntityKey: index.latestByEntityKey ?? {},
    entityIdsByType,
  }
}

function ensureDataDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
}

function safeParse<T>(value: unknown, schema: { parse(input: unknown): T }) {
  return schema.parse(value)
}

function readIndex(): StoreIndex {
  ensureDataDir()
  if (!existsSync(INDEX_PATH)) return emptyIndex()

  try {
    return normalizeIndex(JSON.parse(readFileSync(INDEX_PATH, "utf8")) as Partial<StoreIndex>)
  } catch {
    return emptyIndex()
  }
}

function writeIndex(index: StoreIndex) {
  ensureDataDir()
  writeFileSync(INDEX_PATH, `${JSON.stringify(normalizeIndex(index), null, 2)}\n`)
}

function appendRecord(record: JsonlRecord) {
  ensureDataDir()
  appendFileSync(RECORDS_PATH, `${JSON.stringify(record)}\n`)

  const index = readIndex()
  index.updatedAt = new Date().toISOString()
  index.latestByEntityKey[`${record.entityType}:${record.entityId}`] = record.revision
  const ids = index.entityIdsByType[record.entityType]
  if (!ids.includes(record.entityId)) ids.push(record.entityId)
  writeIndex(index)
}

function getNow() {
  return new Date().toISOString()
}

function makeSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `book-${crypto.randomUUID().slice(0, 8)}`
}

function readRecords(): JsonlRecord[] {
  ensureDataDir()
  if (!existsSync(RECORDS_PATH)) return []

  const text = readFileSync(RECORDS_PATH, "utf8").trim()
  if (!text) return []

  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as JsonlRecord)
}

function currentRevision(records: JsonlRecord[], entityType: EntityType, entityId: string) {
  const key = `${entityType}:${entityId}`
  return (
    records.filter(
      (record) => `${record.entityType}:${record.entityId}` === key,
    ).length + 1
  )
}

function latestMap(records: JsonlRecord[]) {
  const map = new Map<string, JsonlRecord>()
  for (const record of records) {
    map.set(`${record.entityType}:${record.entityId}`, record)
  }
  return map
}

function collect<T>(
  records: JsonlRecord[],
  entityType: EntityType,
  schema: { parse(input: unknown): T },
): T[] {
  const map = latestMap(records)
  return [...map.values()]
    .filter((record) => record.entityType === entityType)
    .map((record) => safeParse(record.payload, schema))
}

function seedWorkspace() {
  if (existsSync(RECORDS_PATH)) return

  const now = getNow()
  const bookId = "book-little-lantern"
  const draftId = "draft-little-lantern"
  const chapterOneId = "chapter-bright-cave"
  const chapterTwoId = "chapter-rain-window"
  const pages = [
    {
      id: "page-1",
      bookId,
      chapterId: chapterOneId,
      order: 1,
      title: "A Lantern in the Dark",
      text: "Milo finds a tiny lantern that glows brighter every time he shares a kind word.",
      phonics: ["l", "n", "m", "sh"],
      vocabulary: ["glow", "share", "bright", "kind"],
      illustrationPrompt: "A child holding a warm lantern in a blue cave with soft fox light.",
      characterIds: ["character-milo"],
      settingIds: ["setting-cave"],
      updatedAt: now,
    },
    {
      id: "page-2",
      bookId,
      chapterId: chapterOneId,
      order: 2,
      title: "Fox and Feather",
      text: "A fox with a feathered scarf helps Milo carry the lantern through a tunnel of echoing stone.",
      phonics: ["f", "h", "sh"],
      vocabulary: ["help", "carry", "echo", "feather"],
      illustrationPrompt: "A fox guide with a feather scarf and lantern reflections on stone walls.",
      characterIds: ["character-milo", "character-fox"],
      settingIds: ["setting-cave"],
      updatedAt: now,
    },
    {
      id: "page-3",
      bookId,
      chapterId: chapterOneId,
      order: 3,
      title: "The Warmest Word",
      text: "When Milo says thank you, the lantern blooms like sunrise and the tunnel opens to a garden roof.",
      phonics: ["th", "w", "r"],
      vocabulary: ["thank", "sunrise", "garden", "open"],
      illustrationPrompt: "Sunrise light spilling from a tunnel into a roof garden of moss, ropes, and paper stars.",
      characterIds: ["character-milo", "character-fox"],
      settingIds: ["setting-garden"],
      updatedAt: now,
    },
    {
      id: "page-4",
      bookId,
      chapterId: chapterTwoId,
      order: 4,
      title: "Window Rain",
      text: "Rain taps the glass while Milo shares the lantern with a sleepy cat and the whole room softens.",
      phonics: ["r", "t", "w"],
      vocabulary: ["rain", "window", "sleepy", "soften"],
      illustrationPrompt: "A rainy window, cozy room, cat on a cushion, lantern glow spreading warm amber light.",
      characterIds: ["character-milo", "character-cat"],
      settingIds: ["setting-room"],
      updatedAt: now,
    },
    {
      id: "page-5",
      bookId,
      chapterId: chapterTwoId,
      order: 5,
      title: "A Pocket Parade",
      text: "Milo learns that brave steps can be small when they are shared with a friend.",
      phonics: ["p", "b", "d"],
      vocabulary: ["brave", "share", "friend", "small"],
      illustrationPrompt: "A child, fox, and cat making a tiny parade with lanterns and ribbons through a room.",
      characterIds: ["character-milo", "character-fox", "character-cat"],
      settingIds: ["setting-room"],
      updatedAt: now,
    },
    {
      id: "page-6",
      bookId,
      chapterId: chapterTwoId,
      order: 6,
      title: "The Last Glow",
      text: "By bedtime, the lantern rests by the bed and glows just enough to keep bad dreams away.",
      phonics: ["b", "l", "g"],
      vocabulary: ["bedtime", "dreams", "rest", "glow"],
      illustrationPrompt: "A calm bedroom with a bedside lantern, moonlight, and soft blankets in deep blue.",
      characterIds: ["character-milo", "character-cat"],
      settingIds: ["setting-room"],
      updatedAt: now,
    },
  ] satisfies Page[]

  const characters = [
    {
      id: "character-milo",
      bookId,
      scope: "book",
      name: "Milo",
      role: "Curious lead",
      description: "A young child who learns to trust small acts of kindness.",
      visualNotes: "Round face, bright yellow rain boots, red scarf, pocket lantern.",
      continuityNotes: "Always carries the lantern with both hands when excited.",
      updatedAt: now,
    },
    {
      id: "character-fox",
      bookId,
      scope: "book",
      name: "Fox",
      role: "Guiding friend",
      description: "A fox with calm eyes and a feather scarf who helps Milo through dark places.",
      visualNotes: "Rust fur, teal feather scarf, angular silhouette, patient expression.",
      continuityNotes: "Fox stays on Milo's left side during travel scenes.",
      updatedAt: now,
    },
    {
      id: "character-cat",
      bookId,
      scope: "book",
      name: "Cat",
      role: "Quiet companion",
      description: "A sleepy cat who warms up to the lantern light.",
      visualNotes: "Cream fur, closed eyes, curled tail, round cushion pose.",
      continuityNotes: "Cat is drawn smaller than Milo and often resting.",
      updatedAt: now,
    },
  ] satisfies Character[]

  const settings = [
    {
      id: "setting-cave",
      bookId,
      scope: "book",
      name: "Blue Cave",
      description: "A stone tunnel with sparkling dust and gentle echoes.",
      sensoryNotes: "Cool blues, faint water drip, starry mineral sparkles.",
      updatedAt: now,
    },
    {
      id: "setting-garden",
      bookId,
      scope: "book",
      name: "Roof Garden",
      description: "A garden growing across rooftops with ropes, moss, and paper stars.",
      sensoryNotes: "Fresh green, late sun, soft wind, climbing vines.",
      updatedAt: now,
    },
    {
      id: "setting-room",
      bookId,
      scope: "book",
      name: "Bedroom",
      description: "A cozy room with a window, cushions, and a low bed.",
      sensoryNotes: "Rain against glass, amber lamp light, blankets, sleepiness.",
      updatedAt: now,
    },
  ] satisfies Setting[]

  const chapters = [
    {
      id: chapterOneId,
      bookId,
      title: "Light for the Tunnel",
      summary: "Milo meets the lantern, the fox, and learns a warm word can light the way.",
      order: 1,
      pageIds: ["page-1", "page-2", "page-3"],
      updatedAt: now,
    },
    {
      id: chapterTwoId,
      bookId,
      title: "Light for the Room",
      summary: "The lantern returns home and helps the room feel safe before sleep.",
      order: 2,
      pageIds: ["page-4", "page-5", "page-6"],
      updatedAt: now,
    },
  ] satisfies Chapter[]

  const draft: Draft = {
    id: draftId,
    bookId,
    outline: [
      "Introduce Milo and the glowing lantern.",
      "Bring in the fox guide and the roof garden.",
      "End with the lantern becoming a bedtime comfort.",
    ],
    pageOrder: pages.map((page) => page.id),
    chapterOrder: chapters.map((chapter) => chapter.id),
    illustrationNotes: [
      "Keep the lantern warm and readable on every page.",
      "Reuse Milo, Fox, and Cat with consistent color cues.",
      "Favor compact, print-friendly scenes with clear foreground shapes.",
    ],
    exportFormats: ["web", "pdf"],
    notes: "Seeded sample book ready for editing.",
    updatedAt: now,
  }

  const book: Book = {
    id: bookId,
    slug: "little-lantern",
    title: "Little Lantern",
    subtitle: "A short decodable book about kind words and glowing light",
    summary:
      "A six-page book that reuses the same characters and settings so early readers can track continuity.",
    readingLevel: "level-1",
    phonicsFocus: ["l", "n", "m", "sh", "th", "w", "r"],
    vocabularyFocus: ["glow", "share", "kind", "brave", "dreams"],
    targetPageCount: 6,
    activeDraftId: draftId,
    latestVersionId: "version-1",
    status: "draft",
    createdAt: now,
    updatedAt: now,
  }

  const assetProjects = [
    createAssetProject({
      bookId,
      kind: "character",
      name: "Milo",
      description: "A young child who learns to trust small acts of kindness.",
      continuityNotes: "Always carries the lantern with both hands when excited.",
    }),
    createAssetProject({
      bookId,
      kind: "character",
      name: "Fox",
      description: "A fox with calm eyes and a feather scarf who helps Milo through dark places.",
      continuityNotes: "Fox stays on Milo's left side during travel scenes.",
    }),
    createAssetProject({
      bookId,
      kind: "character",
      name: "Cat",
      description: "A sleepy cat who warms up to the lantern light.",
      continuityNotes: "Cat is drawn smaller than Milo and often resting.",
    }),
    createAssetProject({
      bookId,
      kind: "setting",
      name: "Blue Cave",
      description: "A stone tunnel with sparkling dust and gentle echoes.",
      continuityNotes: "Cool blues, faint water drip, and starry mineral sparkles should remain visible.",
    }),
    createAssetProject({
      bookId,
      kind: "setting",
      name: "Roof Garden",
      description: "A garden growing across rooftops with ropes, moss, and paper stars.",
      continuityNotes: "Fresh green, late sun, and climbing vines should stay legible in every view.",
    }),
    createAssetProject({
      bookId,
      kind: "setting",
      name: "Bedroom",
      description: "A cozy room with a window, cushions, and a low bed.",
      continuityNotes: "Rain against glass, amber lamp light, blankets, and sleepiness define the space.",
    }),
  ]

  const version: Version = {
    id: "version-1",
    bookId,
    label: "Seed baseline",
    locked: false,
    sourceDraftId: draftId,
    snapshot: {
      book,
      draft,
      chapters,
      pages,
      characters,
      settings,
    },
    createdAt: now,
    updatedAt: now,
  }

  appendRecord({
    entityType: "book",
    entityId: book.id,
    revision: 1,
    timestamp: now,
    payload: book,
  })
  appendRecord({
    entityType: "draft",
    entityId: draft.id,
    revision: 1,
    timestamp: now,
    payload: draft,
  })
  for (const chapter of chapters) {
    appendRecord({
      entityType: "chapter",
      entityId: chapter.id,
      revision: 1,
      timestamp: now,
      payload: chapter,
    })
  }
  for (const page of pages) {
    appendRecord({
      entityType: "page",
      entityId: page.id,
      revision: 1,
      timestamp: now,
      payload: page,
    })
  }
  for (const character of characters) {
    appendRecord({
      entityType: "character",
      entityId: character.id,
      revision: 1,
      timestamp: now,
      payload: character,
    })
  }
  for (const setting of settings) {
    appendRecord({
      entityType: "setting",
      entityId: setting.id,
      revision: 1,
      timestamp: now,
      payload: setting,
    })
  }
  appendRecord({
    entityType: "version",
    entityId: version.id,
    revision: 1,
    timestamp: now,
    payload: version,
  })
  for (const assetProject of assetProjects) {
    appendRecord({
      entityType: "assetProject",
      entityId: assetProject.id,
      revision: 1,
      timestamp: now,
      payload: assetProject,
    })
  }
}

export function ensureSeededWorkspace() {
  ensureDataDir()
  if (!existsSync(RECORDS_PATH) || readFileSync(RECORDS_PATH, "utf8").trim() === "") {
    seedWorkspace()
  }
}

export function readWorkspace(): Workspace {
  ensureSeededWorkspace()
  const records = readRecords()

  return {
    books: collect(records, "book", bookSchema),
    drafts: collect(records, "draft", draftSchema),
    versions: collect(records, "version", versionSchema),
    assetProjects: collect(records, "assetProject", assetProjectSchema),
    assetProjectVersions: collect(records, "assetProjectVersion", assetProjectVersionSchema),
    chapters: collect(records, "chapter", chapterSchema),
    pages: collect(records, "page", pageSchema),
    characters: collect(records, "character", characterSchema),
    settings: collect(records, "setting", settingSchema),
    illustrations: collect(records, "illustration", illustrationSchema),
    generationJobs: collect(records, "generationJob", generationJobSchema),
  }
}

function appendTypedRecord<T>(
  entityType: EntityType,
  entityId: string,
  payload: T,
  records: JsonlRecord[],
) {
  const revision = currentRevision(records, entityType, entityId)
  const record: JsonlRecord = {
    entityType,
    entityId,
    revision,
    timestamp: getNow(),
    payload,
  }
  appendRecord(record)
  return payload
}

export function upsertBook(book: Book) {
  ensureSeededWorkspace()
  return appendTypedRecord("book", book.id, book, readRecords()) as Book
}

export function createBook(input?: {
  title?: string
  subtitle?: string
  summary?: string
  readingLevel?: Book["readingLevel"]
  phonicsFocus?: string[]
  vocabularyFocus?: string[]
  targetPageCount?: number
}) {
  ensureSeededWorkspace()
  const now = getNow()
  const title = input?.title?.trim() || "Untitled Book"
  const subtitle = input?.subtitle?.trim() || "New decodable story"
  const summary = input?.summary?.trim() || "Draft the structure, pages, and reusable assets here."
  const draftId = `draft-${crypto.randomUUID()}`
  const book: Book = {
    id: `book-${crypto.randomUUID()}`,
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
    chapterOrder: [],
    illustrationNotes: [],
    exportFormats: defaultExportFormats,
    notes: "",
    updatedAt: now,
  }
  appendRecord({
    entityType: "book",
    entityId: book.id,
    revision: 1,
    timestamp: now,
    payload: book,
  })
  appendRecord({
    entityType: "draft",
    entityId: draft.id,
    revision: 1,
    timestamp: now,
    payload: draft,
  })
  return book
}

export function upsertDraft(draft: Draft) {
  ensureSeededWorkspace()
  return appendTypedRecord("draft", draft.id, draft, readRecords()) as Draft
}

export function upsertChapter(chapter: Chapter) {
  ensureSeededWorkspace()
  return appendTypedRecord("chapter", chapter.id, chapter, readRecords()) as Chapter
}

export function upsertPage(page: Page) {
  ensureSeededWorkspace()
  return appendTypedRecord("page", page.id, page, readRecords()) as Page
}

export function upsertCharacter(character: Character) {
  ensureSeededWorkspace()
  return appendTypedRecord("character", character.id, character, readRecords()) as Character
}

export function upsertSetting(setting: Setting) {
  ensureSeededWorkspace()
  return appendTypedRecord("setting", setting.id, setting, readRecords()) as Setting
}

export function upsertAssetProject(assetProject: AssetProject) {
  ensureSeededWorkspace()
  return appendTypedRecord("assetProject", assetProject.id, assetProject, readRecords()) as AssetProject
}

export function upsertAssetProjectVersion(assetProjectVersion: AssetProjectVersion) {
  ensureSeededWorkspace()
  return appendTypedRecord(
    "assetProjectVersion",
    assetProjectVersion.id,
    assetProjectVersion,
    readRecords(),
  ) as AssetProjectVersion
}

export function upsertIllustration(illustration: Illustration) {
  ensureSeededWorkspace()
  return appendTypedRecord("illustration", illustration.id, illustration, readRecords()) as Illustration
}

export function upsertGenerationJob(job: GenerationJob) {
  ensureSeededWorkspace()
  return appendTypedRecord("generationJob", job.id, job, readRecords()) as GenerationJob
}

export function getWorkspaceView(selectedBookId?: string): BookWorkspace {
  const workspace = readWorkspace()
  const selectedBook =
    workspace.books.find((book) => book.id === selectedBookId) ?? workspace.books[0]
  const selectedDraft = selectedBook
    ? workspace.drafts.find((draft) => draft.id === selectedBook.activeDraftId)
    : undefined

  return {
    ...workspace,
    selectedBookId: selectedBook?.id ?? "",
    selectedBook,
    selectedDraft,
  }
}

export function getBookSnapshot(bookId: string): BookSnapshot | undefined {
  const workspace = readWorkspace()
  const book = workspace.books.find((entry) => entry.id === bookId)
  if (!book) return undefined
  const draft = workspace.drafts.find((entry) => entry.id === book.activeDraftId)
  if (!draft) return undefined

  return {
    book,
    draft,
    chapters: workspace.chapters.filter((chapter) => chapter.bookId === bookId),
    pages: workspace.pages.filter((page) => page.bookId === bookId),
    characters: workspace.characters.filter((character) => character.bookId === bookId),
    settings: workspace.settings.filter((setting) => setting.bookId === bookId),
  }
}

export function getAssetProjectSnapshot(assetProjectId: string) {
  const workspace = readWorkspace()
  const project = workspace.assetProjects.find((entry) => entry.id === assetProjectId)
  if (!project) return undefined
  return { project }
}

export function updateBookDraft(
  bookId: string,
  updater: (draft: Draft, snapshot: BookSnapshot) => Draft,
) {
  const snapshot = getBookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const updatedDraft = updater(snapshot.draft, snapshot)
  upsertDraft(updatedDraft)
  return updatedDraft
}

export function updateBook(
  bookId: string,
  updater: (book: Book, snapshot: BookSnapshot) => Book,
) {
  const snapshot = getBookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const updatedBook = updater(snapshot.book, snapshot)
  upsertBook(updatedBook)
  return updatedBook
}

export function createVersionFromDraft(bookId: string, label: string) {
  const snapshot = getBookSnapshot(bookId)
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
  upsertGenerationJob({
    id: `job-${crypto.randomUUID()}`,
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
  upsertBook({
    ...snapshot.book,
    latestVersionId: version.id,
    status: "published",
    updatedAt: now,
  })
  appendRecord({
    entityType: "version",
    entityId: version.id,
    revision: 1,
    timestamp: now,
    payload: version,
  })
  return version
}

export function createAssetProjectVersion(assetProjectId: string, label: string) {
  const snapshot = getAssetProjectSnapshot(assetProjectId)
  if (!snapshot) throw new Error(`Asset project ${assetProjectId} not found`)
  const now = getNow()
  const version: AssetProjectVersion = {
    id: `asset-project-version-${crypto.randomUUID()}`,
    assetProjectId,
    bookId: snapshot.project.bookId,
    kind: snapshot.project.kind,
    label,
    locked: false,
    snapshot: createAssetProjectVersionSnapshot(snapshot.project),
    createdAt: now,
    updatedAt: now,
  }
  upsertAssetProjectVersion(version)
  upsertAssetProject({
    ...snapshot.project,
    latestVersionId: version.id,
    status: "published",
    updatedAt: now,
  })
  return version
}

export function restoreVersion(versionId: string) {
  const workspace = readWorkspace()
  const version = workspace.versions.find((entry) => entry.id === versionId)
  if (!version) throw new Error(`Version ${versionId} not found`)

  const restoredDraft: Draft = {
    ...version.snapshot.draft,
    id: `draft-${crypto.randomUUID()}`,
    updatedAt: getNow(),
  }
  upsertDraft(restoredDraft)
  upsertBook({
    ...version.snapshot.book,
    activeDraftId: restoredDraft.id,
    latestVersionId: version.id,
    status: "draft",
    updatedAt: getNow(),
  })

  return restoredDraft
}

export function restoreAssetProjectVersion(versionId: string) {
  const workspace = readWorkspace()
  const version = workspace.assetProjectVersions.find((entry) => entry.id === versionId)
  if (!version) throw new Error(`Asset project version ${versionId} not found`)

  const restoredProject: AssetProject = {
    ...version.snapshot.project,
    latestVersionId: version.id,
    status: "draft",
    updatedAt: getNow(),
  }
  upsertAssetProject(restoredProject)
  return restoredProject
}

export function lockVersion(versionId: string, locked: boolean) {
  const workspace = readWorkspace()
  const version = workspace.versions.find((entry) => entry.id === versionId)
  if (!version) throw new Error(`Version ${versionId} not found`)

  const updatedVersion: Version = {
    ...version,
    locked,
    updatedAt: getNow(),
  }
  appendRecord({
    entityType: "version",
    entityId: updatedVersion.id,
    revision: currentRevision(readRecords(), "version", updatedVersion.id),
    timestamp: updatedVersion.updatedAt,
    payload: updatedVersion,
  })
  return updatedVersion
}

export function lockAssetProjectVersion(versionId: string, locked: boolean) {
  const workspace = readWorkspace()
  const version = workspace.assetProjectVersions.find((entry) => entry.id === versionId)
  if (!version) throw new Error(`Asset project version ${versionId} not found`)

  const updatedVersion: AssetProjectVersion = {
    ...version,
    locked,
    updatedAt: getNow(),
  }
  upsertAssetProjectVersion(updatedVersion)
  return updatedVersion
}

export function recordGenerationJob(job: GenerationJob) {
  return upsertGenerationJob(job)
}

export function saveBookSnapshot(snapshot: BookSnapshot) {
  upsertBook(snapshot.book)
  upsertDraft(snapshot.draft)
  snapshot.chapters.forEach((chapter) => upsertChapter(chapter))
  snapshot.pages.forEach((page) => upsertPage(page))
  snapshot.characters.forEach((character) => upsertCharacter(character))
  snapshot.settings.forEach((setting) => upsertSetting(setting))
  return snapshot
}

export function saveAssetProjectSnapshot(project: AssetProject) {
  upsertAssetProject(project)
  return project
}

export function updateBookTitle(bookId: string, title: string, subtitle: string, summary: string) {
  return updateBook(bookId, (book) => ({
    ...book,
    title,
    subtitle,
    summary,
    updatedAt: getNow(),
  }))
}

export function updateReadingMetadata(
  bookId: string,
  readingLevel: Book["readingLevel"],
  phonicsFocus: string[],
  vocabularyFocus: string[],
  targetPageCount: number,
) {
  return updateBook(bookId, (book) => ({
    ...book,
    readingLevel,
    phonicsFocus,
    vocabularyFocus,
    targetPageCount,
    updatedAt: getNow(),
  }))
}

export function updateDraftNotes(
  bookId: string,
  notes: string,
  outline: string[],
  illustrationNotes: string[],
  exportFormats: Draft["exportFormats"],
) {
  return updateBookDraft(bookId, (draft) => ({
    ...draft,
    notes,
    outline,
    illustrationNotes,
    exportFormats,
    updatedAt: getNow(),
  }))
}

export function updatePageRecord(bookId: string, pageId: string, patch: Partial<Page>) {
  const snapshot = getBookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const page = snapshot.pages.find((entry) => entry.id === pageId)
  if (!page) throw new Error(`Page ${pageId} not found`)
  return upsertPage({
    ...page,
    ...patch,
    updatedAt: getNow(),
  })
}

export function updateCharacterRecord(bookId: string, characterId: string, patch: Partial<Character>) {
  const snapshot = getBookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const character = snapshot.characters.find((entry) => entry.id === characterId)
  if (!character) throw new Error(`Character ${characterId} not found`)
  return upsertCharacter({
    ...character,
    ...patch,
    updatedAt: getNow(),
  })
}

export function updateSettingRecord(bookId: string, settingId: string, patch: Partial<Setting>) {
  const snapshot = getBookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const setting = snapshot.settings.find((entry) => entry.id === settingId)
  if (!setting) throw new Error(`Setting ${settingId} not found`)
  return upsertSetting({
    ...setting,
    ...patch,
    updatedAt: getNow(),
  })
}

export function updateAssetProjectRecord(
  assetProjectId: string,
  patch: Partial<AssetProject>,
) {
  const workspace = readWorkspace()
  const project = workspace.assetProjects.find((entry) => entry.id === assetProjectId)
  if (!project) throw new Error(`Asset project ${assetProjectId} not found`)

  const next: AssetProject = {
    ...project,
    ...patch,
    updatedAt: getNow(),
  }
  const shouldRecomposePrompt =
    patch.name !== undefined ||
    patch.description !== undefined ||
    patch.styleGuide !== undefined ||
    patch.layoutSpec !== undefined ||
    patch.continuityNotes !== undefined

  if (typeof patch.prompt === "string") {
    next.prompt = patch.prompt
  } else if (shouldRecomposePrompt) {
    next.prompt = composeAssetPrompt(next)
  }

  return upsertAssetProject(next)
}

export function updateChapterRecord(
  bookId: string,
  chapterId: string,
  patch: Partial<Chapter>,
) {
  const snapshot = getBookSnapshot(bookId)
  if (!snapshot) throw new Error(`Book ${bookId} not found`)
  const chapter = snapshot.chapters.find((entry) => entry.id === chapterId)
  if (!chapter) throw new Error(`Chapter ${chapterId} not found`)
  return upsertChapter({
    ...chapter,
    ...patch,
    updatedAt: getNow(),
  })
}
