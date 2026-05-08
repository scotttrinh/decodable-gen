# ExecPlan

## Objective

Introduce a first-class `World` concept that sits above books, characters, and settings.
Books are written within a world, and pages reference the characters and settings they use.
That removes the need for explicit per-book asset linking while still making the available assets obvious in the writing workflow.

## Why This Change

The current asset studio treats character and setting sheets like book-scoped records that must be linked by name.
That is brittle and already failing in practice because the linking action guesses based on a text match.

The better model is:

- `World` owns the reusable canon.
- `Book` belongs to one world.
- `Character` and `Setting` belong to one world.
- `Page` declares which characters and settings it uses.
- The writing UI surfaces the world’s available assets so authors can reuse them naturally.

This keeps continuity explicit where it matters, without forcing a second manual linking step.

## Scope

### In scope

- Add a new world-level domain model and persistence path.
- Attach books, characters, and settings to a world.
- Update page data so asset usage is driven by page references.
- Update the asset studio so it manages world assets instead of book-linked assets.
- Update the book-writing experience so available world assets are visible while editing pages.
- Migrate seeded/sample data and existing workspace data into the new model as safely as possible.
- Replace the name-based `Link Image` behavior with world-aware asset management.

### Out of scope

- Multi-user collaboration.
- Permissions and access control.
- Cross-world sharing of assets.
- A full relational database migration layer. This plan assumes the current local store format and moves it forward in-place.

## Proposed Model

### World

`World` is the top-level container for reusable canon.

It should store:

- `id`
- `name`
- `description`
- `createdAt`
- `updatedAt`

Future additions can include style guidance, lore notes, and universe-wide constraints, but those are not required for the first pass.

### Book

Each `Book` belongs to exactly one `World`.

The book keeps its own draft/version flow, but it no longer owns the canonical character and setting catalog directly.

### Character and Setting

Each character and setting belongs to a `World`, not to a book.

They remain reusable canon assets that can appear in any book within the same world.

### Page

Each page explicitly records which characters and settings it uses.

That makes continuity traceable from the page outward, instead of trying to infer asset ownership from the asset studio.

## Implementation Plan

1. Extend the data schema for `World`.
   - Add world records to the workspace schema and local store.
   - Update `Book`, `Character`, `Setting`, and `Page` types to include the new world relationship where needed.
   - Keep existing book draft/version behavior intact.

2. Migrate seeded data and current workspace records.
   - Create a default world for the seeded sample book.
   - Move existing books, characters, and settings into that world.
   - Preserve existing IDs where possible so the migration is low-risk.
   - Add a compatibility path for old records so existing local data does not become unusable.

3. Replace implicit asset linking with explicit world membership.
   - Remove the need for `Link Image` to search for a matching character or setting inside a book.
   - Make image generation update the current world asset directly.
   - If a sheet is edited, it should remain the canonical record for that world asset.

4. Update the asset studio around world assets.
   - Let the user browse the world’s character and setting catalog.
   - Keep the editor focused on generating, editing, and versioning asset sheets.
   - Show clearly whether an asset has a generated image and whether it is part of the active world canon.

5. Update the book editor to consume world assets.
   - Show available world characters and settings while editing pages.
   - Let pages declare asset usage directly, so the UI reflects what the page actually needs.
   - Use the world asset catalog as the source of truth for continuity, rather than a book-local lookup.

6. Rework the UI language.
   - Replace book-scoped asset terminology with world-scoped terminology where appropriate.
   - Keep `Book` as the authoring unit for stories.
   - Use `World` or `Universe` consistently for the shared canon container.
   - Avoid introducing two competing concepts for the same thing.

7. Verify the new flow.
   - Add tests for world creation and data migration.
   - Add tests that pages preserve asset references.
   - Add tests that asset generation and image assignment no longer depend on name matching inside a book.
   - Smoke test the book and asset studios to confirm the new world-scoped workflow loads cleanly.

## Milestones

### Milestone 1: Data model

- Add `World` to the schemas and store.
- Make books, characters, settings, and pages world-aware.
- Ensure the workspace can still load seeded data.

### Milestone 2: Asset workflow

- Update the asset studio to operate on world assets.
- Remove brittle name-based linking.
- Preserve generation and versioning behavior for asset sheets.

### Milestone 3: Writing workflow

- Surface world assets in the book editor.
- Bind page asset usage directly to the page record.
- Confirm writers can see what is available without manual asset linking.

### Milestone 4: Cleanup and validation

- Remove obsolete book-scoped assumptions from UI copy and server actions.
- Add regression coverage for the migration and new asset flow.
- Verify the app still seeds, edits, generates, versions, and restores cleanly.

## Success Criteria

- A world exists as the shared canonical container for books, characters, and settings.
- A book can be authored within a world without manually linking assets by name.
- A page can state which assets it uses, and the editor can show those assets clearly.
- The asset studio can generate and version reference sheets without depending on book-local lookup.
- Existing data still loads after the model change.

## Risks

- Existing local records may not all map cleanly if they were created with the current book-scoped assumptions.
- The UI may need more than one pass to settle on the right distinction between `World`, `Book`, and `Page`.
- Page-level asset references can introduce extra editing work if the UI does not make selection fast enough.

## Notes

- Prefer `World` as the primary term unless there is a strong reason to use `Universe` instead.
- Keep the implementation additive where possible, then remove the old assumptions once the new model is stable.
