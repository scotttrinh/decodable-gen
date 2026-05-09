import type { World } from "@/modules/world/types"
import type { Book, Draft, Page, Version } from "@/modules/book/types"
import type { Character, Setting } from "@/modules/canon/types"
import type { Workspace } from "@/modules/workspace/facade"
import type { Style } from "@/modules/style/types"

export function seedWorkspace(workspace: Workspace) {
  const now = new Date().toISOString()
  const worldId = "world-little-lantern"
  const bookId = "book-little-lantern"
  const draftId = "draft-little-lantern"

  const styles: Style[] = [
    {
      id: "style-soft-watercolor",
      name: "Soft Watercolor & Pencil",
      description: "Dreamlike and gentle atmosphere for children's books.",
      promptSnippet: "Soft watercolor washes with delicate pencil outlines, dreamlike and gentle atmosphere.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-digital-gouache",
      name: "Vibrant Digital Gouache",
      description: "Rich textures and bold colors with clean shapes.",
      promptSnippet: "Rich, opaque digital gouache textures with bold colors and clean, simplified shapes.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-pen-ink",
      name: "Classic Pen & Ink",
      description: "Nostalgic, classic storybook feel.",
      promptSnippet: "Traditional pen and ink style with detailed cross-hatching and a nostalgic, classic storybook feel.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-vector",
      name: "Minimalist Vector Art",
      description: "Modern geometric aesthetic with high contrast.",
      promptSnippet: "Clean, flat vector illustrations with a modern geometric aesthetic and high-contrast color palettes.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-papercut",
      name: "Papercut Collage",
      description: "Tactile, handmade 3D appearance.",
      promptSnippet: "Stylized papercut layers with visible shadows and textures, giving a tactile, handmade 3D appearance.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-charcoal",
      name: "Whimsical Charcoal & Pastel",
      description: "Energetic and playful smudged lines.",
      promptSnippet: "Soft, smudged charcoal lines combined with bright pastel accents, energetic and playful.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-retro",
      name: "Retro 1950s Storybook",
      description: "Mid-century modern illustration style.",
      promptSnippet: "Mid-century modern illustration style with limited color palettes, textured overlays, and expressive characters.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-oil",
      name: "Nostalgic Oil Painting",
      description: "Timeless fine-art quality with visible brushstrokes.",
      promptSnippet: "Classic oil painting style with visible brushstrokes, rich lighting, and a timeless, fine-art quality.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-storybook-warm",
      name: "Storybook Warmth",
      description: "Soft gouache and colored-pencil illustration with warm edges.",
      promptSnippet: "Soft gouache and colored-pencil illustration with warm edges, clear silhouettes, tactile paper grain, and restrained highlights. Keep the world approachable, readable, and print-friendly.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-editorial-clean",
      name: "Editorial Clean",
      description: "Crisp editorial illustration with disciplined line work.",
      promptSnippet: "Crisp editorial illustration with disciplined line work, balanced negative space, flat color blocking, and subtle texture. Prioritize shape clarity and compositional discipline.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "style-nocturne-theatrical",
      name: "Nocturne Theatrical",
      description: "Moody theatrical illustration with deep shadows.",
      promptSnippet: "Moody theatrical illustration with deep shadows, luminous accents, and gentle atmospheric depth. Keep contrast controlled so the sheet still reads clearly at thumbnail size.",
      createdAt: now,
      updatedAt: now,
    },
  ]

  const pages: Page[] = [
    {
      id: "page-1",
      bookId,
      worldId,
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
      worldId,
      name: "Milo",
      description: "A young child who learns to trust small acts of kindness.",
      visualNotes: "Round face, bright yellow rain boots, red scarf, pocket lantern.",
      continuityNotes: "Always carries the lantern with both hands when excited.",
      styleGuide: "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
      referenceImageUrl: undefined,
      latestImageGenerationId: undefined,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "character-fox",
      worldId,
      name: "Fox",
      description: "A fox with calm eyes and a feather scarf who helps Milo through dark places.",
      visualNotes: "Rust fur, teal feather scarf, angular silhouette, patient expression.",
      continuityNotes: "Fox stays on Milo's left side during travel scenes.",
      styleGuide: "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
      referenceImageUrl: undefined,
      latestImageGenerationId: undefined,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "character-cat",
      worldId,
      name: "Cat",
      description: "A sleepy cat who warms up to the lantern light.",
      visualNotes: "Cream fur, closed eyes, curled tail, round cushion pose.",
      continuityNotes: "Cat is drawn smaller than Milo and often resting.",
      styleGuide: "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
      referenceImageUrl: undefined,
      latestImageGenerationId: undefined,
      createdAt: now,
      updatedAt: now,
    },
  ]

  const settings: Setting[] = [
    {
      id: "setting-cave",
      worldId,
      name: "Blue Cave",
      description: "A stone tunnel with sparkling dust and gentle echoes.",
      sensoryNotes: "Cool blues, faint water drip, starry mineral sparkles.",
      continuityNotes: "Cool blues, faint water drip, and starry mineral sparkles should remain visible.",
      styleGuide: "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
      referenceImageUrl: undefined,
      latestImageGenerationId: undefined,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "setting-garden",
      worldId,
      name: "Roof Garden",
      description: "A garden growing across rooftops with ropes, moss, and paper stars.",
      sensoryNotes: "Fresh green, late sun, soft wind, climbing vines.",
      continuityNotes: "Fresh green, late sun, and climbing vines should stay legible in every view.",
      styleGuide: "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
      referenceImageUrl: undefined,
      latestImageGenerationId: undefined,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "setting-room",
      worldId,
      name: "Bedroom",
      description: "A cozy room with a window, cushions, and a low bed.",
      sensoryNotes: "Rain against glass, amber lamp light, blankets, sleepiness.",
      continuityNotes: "Rain against glass, amber lamp light, blankets, and sleepiness define the space.",
      styleGuide: "Soft gouache, clear silhouettes, and cozy print-friendly composition.",
      referenceImageUrl: undefined,
      latestImageGenerationId: undefined,
      createdAt: now,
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
      pages,
      characters,
      settings,
      imageGenerations: [],
    },
    createdAt: now,
    updatedAt: now,
  }

  workspace.worlds.upsert(world)
  workspace.books.upsert(book)
  workspace.drafts.upsert(draft)
  for (const page of pages) workspace.pages.upsert(page)
  for (const character of characters) workspace.characters.upsert(character)
  for (const setting of settings) workspace.settings.upsert(setting)
  for (const style of styles) workspace.styles.upsert(style)
  workspace.versions.upsert(version)
}
