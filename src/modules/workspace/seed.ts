import type { World } from "@/modules/world/types"
import type { Book, Chapter, Draft, Page, Version } from "@/modules/book/types"
import type { Character, Setting } from "@/modules/canon/types"
import { buildAssetProjectDraft } from "@/modules/asset/prompt"
import type { Workspace } from "@/modules/workspace/facade"

export function seedWorkspace(workspace: Workspace) {
  const now = new Date().toISOString()
  const worldId = "world-little-lantern"
  const bookId = "book-little-lantern"
  const draftId = "draft-little-lantern"
  const chapterOneId = "chapter-bright-cave"
  const chapterTwoId = "chapter-rain-window"

  const pages: Page[] = [
    {
      id: "page-1",
      bookId,
      worldId,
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
      worldId,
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
      worldId,
      chapterId: chapterOneId,
      order: 3,
      title: "The Warmest Word",
      text: "When Milo says thank you, the lantern blooms like sunrise and the tunnel opens to a garden roof.",
      phonics: ["th", "w", "r"],
      vocabulary: ["thank", "sunrise", "garden", "open"],
      illustrationPrompt:
        "Sunrise light spilling from a tunnel into a roof garden of moss, ropes, and paper stars.",
      characterIds: ["character-milo", "character-fox"],
      settingIds: ["setting-garden"],
      updatedAt: now,
    },
    {
      id: "page-4",
      bookId,
      worldId,
      chapterId: chapterTwoId,
      order: 4,
      title: "Window Rain",
      text: "Rain taps the glass while Milo shares the lantern with a sleepy cat and the whole room softens.",
      phonics: ["r", "t", "w"],
      vocabulary: ["rain", "window", "sleepy", "soften"],
      illustrationPrompt:
        "A rainy window, cozy room, cat on a cushion, lantern glow spreading warm amber light.",
      characterIds: ["character-milo", "character-cat"],
      settingIds: ["setting-room"],
      updatedAt: now,
    },
    {
      id: "page-5",
      bookId,
      worldId,
      chapterId: chapterTwoId,
      order: 5,
      title: "A Pocket Parade",
      text: "Milo learns that brave steps can be small when they are shared with a friend.",
      phonics: ["p", "b", "d"],
      vocabulary: ["brave", "share", "friend", "small"],
      illustrationPrompt:
        "A child, fox, and cat making a tiny parade with lanterns and ribbons through a room.",
      characterIds: ["character-milo", "character-fox", "character-cat"],
      settingIds: ["setting-room"],
      updatedAt: now,
    },
    {
      id: "page-6",
      bookId,
      worldId,
      chapterId: chapterTwoId,
      order: 6,
      title: "The Last Glow",
      text: "By bedtime, the lantern rests by the bed and glows just enough to keep bad dreams away.",
      phonics: ["b", "l", "g"],
      vocabulary: ["bedtime", "dreams", "rest", "glow"],
      illustrationPrompt:
        "A calm bedroom with a bedside lantern, moonlight, and soft blankets in deep blue.",
      characterIds: ["character-milo", "character-cat"],
      settingIds: ["setting-room"],
      updatedAt: now,
    },
  ]

  const characters: Character[] = [
    {
      id: "character-milo",
      bookId,
      worldId,
      scope: "global",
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
      worldId,
      scope: "global",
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
      worldId,
      scope: "global",
      name: "Cat",
      role: "Quiet companion",
      description: "A sleepy cat who warms up to the lantern light.",
      visualNotes: "Cream fur, closed eyes, curled tail, round cushion pose.",
      continuityNotes: "Cat is drawn smaller than Milo and often resting.",
      updatedAt: now,
    },
  ]

  const settings: Setting[] = [
    {
      id: "setting-cave",
      bookId,
      worldId,
      scope: "global",
      name: "Blue Cave",
      description: "A stone tunnel with sparkling dust and gentle echoes.",
      sensoryNotes: "Cool blues, faint water drip, starry mineral sparkles.",
      updatedAt: now,
    },
    {
      id: "setting-garden",
      bookId,
      worldId,
      scope: "global",
      name: "Roof Garden",
      description: "A garden growing across rooftops with ropes, moss, and paper stars.",
      sensoryNotes: "Fresh green, late sun, soft wind, climbing vines.",
      updatedAt: now,
    },
    {
      id: "setting-room",
      bookId,
      worldId,
      scope: "global",
      name: "Bedroom",
      description: "A cozy room with a window, cushions, and a low bed.",
      sensoryNotes: "Rain against glass, amber lamp light, blankets, sleepiness.",
      updatedAt: now,
    },
  ]

  const chapters: Chapter[] = [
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
  ]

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
    worldId,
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

  const world: World = {
    id: worldId,
    name: "Little Lantern",
    description: "A gentle world for the seeded decodable story and its reusable canon.",
    tagline: "A warm, reusable canon for early readers.",
    genre: "Decodable picture books",
    audience: "Pre-reader & level-1 readers",
    styleGuide: "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
    canonNotes: "Keep Milo, Fox, and Cat visually consistent across every scene.",
    createdAt: now,
    updatedAt: now,
  }

  const assetProjects = [
    buildAssetProjectDraft({
      bookId,
      worldId,
      assetId: "character-milo",
      kind: "character",
      name: "Milo",
      description: "A young child who learns to trust small acts of kindness.",
      continuityNotes: "Always carries the lantern with both hands when excited.",
    }),
    buildAssetProjectDraft({
      bookId,
      worldId,
      assetId: "character-fox",
      kind: "character",
      name: "Fox",
      description: "A fox with calm eyes and a feather scarf who helps Milo through dark places.",
      continuityNotes: "Fox stays on Milo's left side during travel scenes.",
    }),
    buildAssetProjectDraft({
      bookId,
      worldId,
      assetId: "character-cat",
      kind: "character",
      name: "Cat",
      description: "A sleepy cat who warms up to the lantern light.",
      continuityNotes: "Cat is drawn smaller than Milo and often resting.",
    }),
    buildAssetProjectDraft({
      bookId,
      worldId,
      assetId: "setting-cave",
      kind: "setting",
      name: "Blue Cave",
      description: "A stone tunnel with sparkling dust and gentle echoes.",
      continuityNotes:
        "Cool blues, faint water drip, and starry mineral sparkles should remain visible.",
    }),
    buildAssetProjectDraft({
      bookId,
      worldId,
      assetId: "setting-garden",
      kind: "setting",
      name: "Roof Garden",
      description: "A garden growing across rooftops with ropes, moss, and paper stars.",
      continuityNotes:
        "Fresh green, late sun, and climbing vines should stay legible in every view.",
    }),
    buildAssetProjectDraft({
      bookId,
      worldId,
      assetId: "setting-room",
      kind: "setting",
      name: "Bedroom",
      description: "A cozy room with a window, cushions, and a low bed.",
      continuityNotes:
        "Rain against glass, amber lamp light, blankets, and sleepiness define the space.",
    }),
  ]

  const version: Version = {
    id: "version-1",
    bookId,
    label: "Seed baseline",
    locked: false,
    sourceDraftId: draftId,
    snapshot: {
      world,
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

  workspace.worlds.upsert(world)
  workspace.books.upsert(book)
  workspace.drafts.upsert(draft)
  for (const chapter of chapters) workspace.chapters.upsert(chapter)
  for (const page of pages) workspace.pages.upsert(page)
  for (const character of characters) workspace.characters.upsert(character)
  for (const setting of settings) workspace.settings.upsert(setting)
  workspace.versions.upsert(version)
  for (const assetProject of assetProjects) workspace.assetProjects.upsert(assetProject)
}
