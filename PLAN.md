# ExecPlan

## Objective

Address two flaws exposed by the New Book wizard:

1. The book pipeline assumes chapters even though our books don't have them, which leaves outline content stranded in `draft.outline` while page text never lands cleanly on real `Page` records.
2. The asset studio conflates "the canonical character/setting" with "an image-generation run" in a single `AssetProject` blob, so newly created assets (e.g. Mimi, Elliott, City Playground) never become `Character`/`Setting` records and are invisible to the wizard's cast step.

This plan removes `Chapter` as a domain concept and splits the existing `AssetProject` into three first-class concepts: `Character`, `Setting`, and `ImageGeneration`.

## Why This Change

### Chapters

`Chapter` exists in the schema but doesn't reflect how decodable books are actually authored here — books are short, page-ordered, and chapter-less. The lingering concept causes real bugs:

- `createBook` makes a draft with no chapters, so the `pages` generation step emits `chapterId`s that point nowhere and the page records render as "Unassigned".
- The book-studio UI shows a Chapter column that's always empty.
- Booklet/PDF rendering carries chapter-aware code paths that never branch.

Removing chapters simplifies the model and unblocks the wizard pipeline.

### Asset model

Today an `AssetProject` plays three roles at once: it stores canon metadata (name, description, style guide, continuity notes), it stores a layout spec used to build prompts, and it stores the generated image URL/path. The downstream `Character`/`Setting` records exist only as shells the user must pre-create and manually link to by name.

That conflation is the root cause of the wizard's empty cast list. The cleaner split is:

- `Character` and `Setting` are the canonical world assets. They own the metadata required to compose an image prompt (description, visual notes, continuity notes, style guide reference). They are what the wizard, the page editor, and any future continuity tooling reads.
- `ImageGeneration` is an immutable record of one generation run. It stores the exact prompt that was used, the resulting image URI (and media type), the model id, and a pointer back to the `Character` or `Setting` it was generated for. Adjustments produce new `ImageGeneration` records rather than mutating prior ones.
- The "asset studio" becomes a UI that edits a `Character`/`Setting` and triggers `ImageGeneration` runs against it.

This makes the canon list authoritative, removes the brittle name-match in `linkAssetProjectImageAction`, and gives us a real history of generations per asset.

## Scope

### In scope

- Delete `Chapter` from types, repositories, workspace facade, seeds, persistence migrations, generation pipeline, book studio UI, booklet/PDF rendering, and tests.
- Replace the `AssetProject` / `AssetProjectVersion` model with `Character`, `Setting`, and `ImageGeneration` entities, plus the supporting repositories, services, and UI.
- Migrate existing `.data/records.jsonl` content: drop chapter records, fold `assetProject` records into `Character`/`Setting` + `ImageGeneration` rows.
- Update the New Book wizard so its cast step reads the canonical `Character`/`Setting` lists and so the generation pipeline produces real page records without chapter references.
- Update the asset studio so creating "Mimi" creates a `Character` directly, and generating an image creates an `ImageGeneration` linked to it.

### Out of scope

- Multi-user collaboration, permissions, cross-world sharing.
- Re-architecting the workspace persistence adapter beyond the migration needed for this change.
- Reworking the world-level model itself (worlds remain as they are today).
- Any changes to the version/draft lifecycle for books beyond removing chapter fields.

## Proposed Model

### Removed: `Chapter`

`Chapter`, `ChapterRepository`, `chapter`-typed records, `chapterOrder` on drafts, `chapterId` on pages, and the `chapter`-aware code paths in booklet/PDF rendering are deleted. Pages remain ordered by `Draft.pageOrder` (or by `page.order`).

### `Character`

Owns the canonical character record for a world. Fields:

- `id`, `worldId`, `name`
- `role`, `description`, `visualNotes`, `continuityNotes` — used to compose prompts.
- `styleGuide` — per-character override, optional; otherwise inherits from the world.
- `referenceImageUrl` — denormalized pointer to the latest accepted `ImageGeneration`'s image URI, for fast UI reads.
- `latestImageGenerationId` — points at the `ImageGeneration` currently designated as the reference image.
- `createdAt`, `updatedAt`.

The `bookId` and `scope` fields go away. Characters are world-scoped only.

### `Setting`

Symmetric to `Character`:

- `id`, `worldId`, `name`
- `description`, `sensoryNotes`, `continuityNotes`, `styleGuide`.
- `referenceImageUrl`, `latestImageGenerationId`.
- `createdAt`, `updatedAt`.

### `ImageGeneration`

Immutable record of one generation run.

- `id`
- `worldId`
- `subjectKind: "character" | "setting"`
- `subjectId` — the `Character` or `Setting` id.
- `prompt` — the exact text submitted to the model.
- `adjustments` — optional follow-up tweak text, if this run was an "adjust" mode pass.
- `parentGenerationId` — optional; set when this run is an adjustment of a previous generation.
- `imageUrl`, `imagePath`, `mediaType`.
- `model` — model id used.
- `source: "ai-gateway" | "local-fallback"`.
- `createdAt`.

`ImageGeneration` records are append-only; "publishing" a generation means updating the parent `Character`/`Setting`'s `latestImageGenerationId` and `referenceImageUrl`.

### Pages

`Page` keeps its existing field set minus `chapterId`. It continues to reference characters and settings via `characterIds` and `settingIds`.

## Implementation Plan

1. Remove the `Chapter` concept.
   - Delete chapter types, schemas, repository, service helpers, and workspace facade entries.
   - Strip `chapterId` from `Page`, `chapterOrder` from `Draft`, and any chapter handling in the generation pipeline.
   - Remove chapter columns and rendering from `book-studio.tsx`, booklet, and PDF code.
   - Update `seedWorkspace` to stop emitting chapter records.
   - Add a migration step in the JSONL adapter that ignores existing `chapter` records and strips `chapterId` / `chapterOrder` from old page/draft payloads on read.

2. Introduce `ImageGeneration` and rework canon types.
   - Add `imageGenerationSchema` and the corresponding repository.
   - Expand `Character` and `Setting` schemas with the prompt-relevant metadata and `latestImageGenerationId`; drop `bookId`/`scope`.
   - Add a service module for canon assets that handles create/update for `Character`/`Setting` and create/promote for `ImageGeneration`.
   - Compose prompts from the canon record (plus optional per-run adjustments) instead of from a separate asset project.

3. Retire `AssetProject` / `AssetProjectVersion`.
   - Delete `src/modules/asset/*` repository/service surface area.
   - Migrate existing `assetProject` records: each row becomes a `Character` or `Setting` (using its `name`, `description`, `styleGuide`, `continuityNotes`) plus, when `generatedOutput` has an `imageUrl`, an `ImageGeneration` capturing the prompt and image URI. Set the canon record's `latestImageGenerationId` and `referenceImageUrl` from that generation.
   - Drop `assetProjectVersion` records during migration; the new `ImageGeneration` history covers the same need.

4. Update server actions.
   - Replace `createAssetProjectAction`, `saveAssetProjectAction`, `generateAssetProjectAction`, `linkAssetProjectImageAction`, `createAssetProjectVersionAction`, `restoreAssetProjectVersionAction`, `lockAssetProjectVersionAction` with:
     - `createCharacterAction` / `createSettingAction` (already exist; broaden to accept full metadata).
     - `updateCharacterAction` / `updateSettingAction`.
     - `generateCharacterImageAction` / `generateSettingImageAction` — compose prompt from the canon record, run the image model, persist a new `ImageGeneration`, and (in non-adjust mode) update the canon record's reference pointers.
     - `setCharacterReferenceImageAction` / `setSettingReferenceImageAction` — promote a specific `ImageGeneration` as the reference.
   - Remove the name-based `Link Image` flow entirely.

5. Rework the asset studio UI.
   - List the world's `Character` and `Setting` records directly.
   - The editor pane edits canon metadata and shows a generations panel listing every `ImageGeneration` with its prompt and image, with actions to "use as reference" and "adjust".
   - Adjusting a generation creates a new child `ImageGeneration` with `parentGenerationId` set; promoting one updates the canon record.

6. Fix the New Book wizard pipeline.
   - The cast step already reads `view.characters` / `view.settings`; once migration runs, Mimi/Elliott/City Playground will appear there. Confirm filtering by world.
   - In `runGenerationStep`, drop the chapter id from the `pages` schema and stop relying on chapter look-ups.
   - Tighten the `outline` schema: rename the `notes` field to `illustrationNotes` and add zod field descriptions so the model stops treating it as a vocabulary scratchpad. Add a separate (optional) `phonicsCommentary` field if the model wants somewhere to put that content, and discard it.
   - Adjust the wizard prompt context block so phonics/vocabulary guidance reads as constraints on page text generation, not as illustration notes.

7. Verify.
   - Update existing tests for workspace, book service, and booklet rendering to drop chapters.
   - Add unit tests for the canon service (create character, generate image, promote generation).
   - Add a migration test that loads a pre-change `records.jsonl` fixture and asserts the resulting workspace has the expected `Character`/`Setting`/`ImageGeneration` rows and no `chapter`/`assetProject` rows.
   - Add a wizard-pipeline test that asserts pages produced without chapter references and that `illustrationNotes` no longer carries vocabulary guidance.
   - Manual smoke: run the wizard end-to-end against the local persistence to confirm Mimi/Elliott/City Playground are selectable in the cast step and that the book editor shows real page text.

## Milestones

### Milestone 1: Remove chapters

Types, repositories, services, UI, seeds, and the JSONL migration are all chapter-free. App still loads and the existing pre-migration data still renders (minus chapter columns).

### Milestone 2: Canon + ImageGeneration model

`Character`, `Setting`, and `ImageGeneration` are first-class. Migration translates existing `assetProject` rows into the new shape on first load. Old asset-project code paths are deleted.

### Milestone 3: UI and actions

Asset studio operates on canon assets and shows generation history. Server actions are renamed/replaced. Name-based `Link Image` is gone.

### Milestone 4: Wizard fixes and validation

Wizard pipeline produces real pages without chapter references. Outline / illustration notes no longer leak vocabulary guidance. Tests cover the new model and migration.

## Success Criteria

- `Chapter` no longer appears anywhere in `src/`, schemas, persistence, or UI.
- A user-created character (e.g. "Mimi") shows up in the New Book wizard's cast step on the same world without any manual linking.
- Generating an image for a character produces an `ImageGeneration` record and updates the character's reference image; subsequent adjustments append to the history rather than overwriting.
- A book scaffolded by the wizard has real `Page` records with text generated against the chosen cast, and `Outline` / `Illustration Notes` contain only the content their labels imply.
- Pre-existing `.data/records.jsonl` loads cleanly post-migration with no orphaned data.

## Risks

- The migration touches every existing record in `.data/`. We need a fixture-based test before relying on it against the live store.
- Splitting `AssetProject` into `Character` + `ImageGeneration` will break in-flight UI state if the studio isn't updated in the same change set; sequence the work so the UI swap lands with the model change.
- Removing `chapter` invalidates any external integrations that read the JSONL (none today, but worth noting).

## Notes

- Keep the new `ImageGeneration` schema strict and append-only; resist the urge to mutate generations in place.
- After this lands, the `assetProjectKindValues` enum collapses into the existing `Character` / `Setting` distinction and can be removed.
