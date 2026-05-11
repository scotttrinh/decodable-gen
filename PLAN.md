# ExecPlan: Production Readiness for Decodable Book Generation

## Objective

Make the app reliable enough to generate, edit, validate, read, and export Orton-Gillingham inspired decodable books without stale data, misleading UI actions, or unchecked AI output.

This plan addresses the issues found in the implementation audit:

1. [complete] Regenerating pages can leave stale page records attached to a book.
2. Decodability is prompt-only and not validated.
3. The Characters, Settings, and Illustrations generation buttons record job output but do not persist useful domain data.
4. Reader and PDF exports omit selected page illustrations.
5. Selecting a page illustration can accidentally persist unrelated unsaved page edits.
6. Asset image adjustment immediately replaces the canonical reference image instead of requiring explicit promotion.
7. `pnpm lint` fails, so the project does not have a clean quality gate.

## Non-Goals

- Do not attempt to make the app a clinical or certified OG curriculum product.
- Do not introduce multi-user auth or permissions in this pass.
- Do not replace JSONL persistence with a database.
- Do not redesign the whole UI beyond what is necessary for correctness and validation visibility.
- Do not remove the local fallback generation behavior unless it directly conflicts with validation.

## Guiding Principles

- AI output is a draft, not a source of truth. Persist only normalized, validated domain records.
- User-visible generation buttons must either perform real persisted work or be disabled/renamed so their behavior is honest.
- Exports must reflect the same canonical book state shown in the editor.
- Decodability validation should be deterministic and testable even when AI services are unavailable.
- Fixes should include regression tests that fail against the current behavior.

## Phase 1: Establish a Clean Baseline

### Work

- [complete] Fix all current `pnpm lint` errors.
- Remove unused imports and obsolete eslint-disable comments where possible.
- Replace `any` in migrations with explicit legacy payload helper types or `Record<string, unknown>` helpers.
- Rename the local `module` binding in migration discovery to avoid Next's `no-assign-module-variable` rule.
- [complete] Refactor `BookStudio` state initialization so it does not call `setState` synchronously inside an effect. Prefer keying a child form component by `bookId:draftId` or computing the initial state at the component boundary.
- Escape unescaped JSX quotes in the style library.

### Automated Acceptance Criteria

- `pnpm lint` exits 0.
- `pnpm test` exits 0.
- `pnpm build` exits 0.
- No lint suppressions are added unless they include a specific reason and cannot be avoided pragmatically.

### Manual Acceptance Criteria

- Open the book editor and switch between books. The form should still show the selected book's current title, subtitle, summary, reading constraints, outline, and notes.
- Open the style library. Style prompt snippets should render correctly and not show broken escaping.

## Phase 2: Prevent Stale Pages After Regeneration

### Problem

`saveBookSnapshot` upserts pages from the latest generated snapshot but never removes page records that used to belong to the book. If a regeneration returns fewer pages or different page ids, old pages remain in the workspace and are still shown/exported.

### Work

- [complete] Add a deletion/tombstone capability to the persistence abstraction.
- Update JSONL persistence to support tombstone records without corrupting migration records or revision history.
- Update in-memory persistence with equivalent delete behavior.
- Update repositories with `delete(id)` and, where useful, `replaceForBook(bookId, pages)` or a domain-specific service helper.
- Update `saveBookSnapshot` so book pages are reconciled exactly to `snapshot.pages`: current pages remain/upsert, omitted pages are tombstoned.
- Ensure `draft.pageOrder` is aligned with the persisted page set after page generation.
- Add migration/index behavior that ignores tombstoned latest records in `find` and `findAll`.

### Automated Acceptance Criteria

- Add a unit test that creates a book with pages `page-1`, `page-2`, `page-3`, saves a later snapshot with only `page-a`, `page-b`, and asserts `bookSnapshot(bookId).pages` returns exactly `page-a`, `page-b`.
- Add a JSONL adapter test proving deleted entities do not appear in repository `findAll()` after process restart.
- Add a generation service test where the AI mock returns fewer pages than before and assert stale pages are gone.
- `pnpm test` exits 0.
- `pnpm build` exits 0.

### Manual Acceptance Criteria

- Generate a book with 8 pages.
- Change target page count to 4 and regenerate pages.
- Confirm the book editor, page studio routes, reader, and PDF export show only the 4 current pages.
- Confirm old page routes return not found or are no longer linked.

## Phase 3: Add Deterministic Decodability Validation

### Problem

The app asks the AI to follow phonics/vocabulary constraints but does not verify the generated text. This can produce non-decodable text while presenting it as decodable.

### Work

- [complete] Add a `src/modules/decodability/` module with deterministic validation.
- Define a first-pass model that is honest and useful:
  - Normalize page text into words.
  - Track allowed focus patterns from book/page phonics.
  - Track explicit vocabulary/sight words.
  - Flag unknown words, unfocused advanced patterns, punctuation-only tokens, and repeated questionable forms.
  - Return a structured report with severity, word, reason, suggested action, and page id.
- Add a small built-in baseline list appropriate for early readers, separated from sight/vocabulary words.
- Add validation functions:
  - `validatePageDecodability(page, book)`
  - `validateBookDecodability(snapshot)`
  - `summarizeDecodability(report)`
- Persist validation reports either as derived data in generation job output or as a first-class lightweight record if the UI needs history. Prefer derived-on-read unless performance becomes a problem.
- Run validation automatically after the wizard pipeline and after manual page saves.
- Surface validation in the UI:
  - Book overview shows pass/warning/error summary.
  - Page studio shows flagged words with reasons.
  - Reader/export pages can optionally show hidden metadata only in editor/debug contexts, not in the child-facing reader by default.
- Do not block saving text. Instead, clearly mark "Needs review" when validation finds issues.

### Automated Acceptance Criteria

- Unit tests cover normalization, case handling, punctuation, contractions or apostrophes if supported, and repeated words.
- Unit tests cover at least these cases:
  - A page using only allowed CVC short-a words passes when short-a is selected.
  - A page containing a long-vowel team word is flagged when only short-a is selected.
  - A configured sight/vocabulary word is allowed even if not decodable by the selected focus.
  - Unknown proper names from selected characters/settings are either allowed or flagged with a distinct "proper noun" reason according to the chosen policy.
- A generation pipeline test asserts validation runs after generated pages are persisted.
- `pnpm test` exits 0.
- `pnpm lint` exits 0.

### Manual Acceptance Criteria

- Create a short-a focused book and intentionally enter a page with words like "train" and "night".
- Confirm the page studio flags those words with clear reasons.
- Add "train" as vocabulary/sight word and confirm the warning changes or disappears according to policy.
- Generate a wizard book and confirm the overview includes a validation summary before manual review.
- Confirm the reader still presents a clean child-facing reading view.

## Phase 4: Make Generation Buttons Persist Real Domain Data

### Problem

The Characters, Settings, and Illustrations generation steps currently record job output but do not update the canonical workspace in a useful way.

### Work

- [complete] Decide button semantics explicitly:
  - `Characters`: propose or create canonical character records for the book's world.
  - `Settings`: propose or create canonical setting records for the book's world.
  - `Illustrations`: generate actual page illustration records or be renamed to "Plan Illustration Prompts" if no images are generated.
- Implement persistence for `characters` and `settings` generation:
  - Normalize AI-generated records to world-scoped `Character` and `Setting` entities.
  - Preserve existing selected records where possible instead of duplicating by name.
  - Avoid accepting AI-supplied arbitrary ids unless sanitized or replaced with app-generated ids.
  - Add job output that maps generated suggestions to persisted ids.
- Implement persistence for `illustrations` generation:
  - Either call `generatePageIllustration` for selected/all pages, or remove/disable the button until that is feasible.
  - If generating all illustrations, run in a controlled sequence with progress/job records and local fallback behavior.
- Update UI labels and toast messages so they describe what was actually created or updated.

### Automated Acceptance Criteria

- Add tests for character generation that mock structured output and assert canonical `Character` records are upserted with the book world id.
- Add tests for setting generation that mock structured output and assert canonical `Setting` records are upserted with the book world id.
- Add tests that AI-supplied ids are not trusted when they conflict with existing records from another world.
- Add tests for illustrations generation that assert `Illustration` records are created for target pages, or assert the button is disabled/removed if generation is intentionally deferred.
- `pnpm test` exits 0.
- `pnpm lint` exits 0.

### Manual Acceptance Criteria

- Click `Characters` in the book editor. Confirm new/proposed characters appear in the world asset library and in the wizard cast list for that world.
- Click `Settings`. Confirm settings appear in the world asset library and wizard cast list.
- Click `Illustrations`. Confirm the result is either real generated page illustrations visible in page studio or the UI no longer offers a misleading generation action.
- Confirm repeated clicks do not create obvious duplicates for the same named character/setting without user intent.

## Phase 5: Render Selected Illustrations in Reader and PDF

### Problem

The page studio can generate and select illustrations, but the reader and PDF export only render text.

### Work

- Extend `BookSnapshot` or export helpers with page-to-selected-illustration resolution.
- Make selected illustration resolution deterministic:
  - Use `page.selectedIllustrationId` when it points to a valid illustration for that page.
  - Fall back to latest generated illustration for that page.
  - Fall back to no image/placeholder.
- Update reader page cards to show selected illustrations with accessible alt text.
- Update PDF rendering to include images. If `@react-pdf/renderer` cannot fetch internal asset URLs reliably, resolve `imagePath` to local bytes/data URI before rendering.
- Update booklet layout so illustrations and text fit a child-readable format.
- Add graceful behavior for missing files.

### Automated Acceptance Criteria

- Add a unit test for selected illustration resolution:
  - selected id wins over latest.
  - missing selected id falls back to latest.
  - no image returns undefined.
- Add a PDF rendering test or snapshot-smoke test with a local generated asset and assert `renderBookPdfBuffer` produces a non-empty PDF without throwing.
- Add a reader/rendering test if the project has or adds a React test setup; otherwise cover the resolver and PDF smoke at minimum.
- `pnpm test` exits 0.
- `pnpm build` exits 0.

### Manual Acceptance Criteria

- Generate two illustrations for one page.
- Select the older one.
- Open the reader and confirm the selected older illustration appears.
- Download/open the PDF and confirm the same selected illustration appears.
- Delete or temporarily move the underlying generated image file and confirm reader/PDF fail gracefully rather than crashing.

## Phase 6: Make Illustration Selection a Narrow Mutation

### Problem

Selecting a thumbnail currently calls the broad page save path and sends title, text, phonics, vocabulary, prompt, and asset fields. That can accidentally persist unrelated unsaved edits.

### Work

- [complete] Add a dedicated `selectPageIllustrationAction` with schema:
  - `bookId`
  - `pageId`
  - `illustrationId`
- Validate that the page belongs to the book.
- Validate that the illustration belongs to the page.
- Update only `selectedIllustrationId` and `updatedAt`.
- Revalidate the book, reader, page studio, and PDF route.
- Update `PageStudio` thumbnails to call this action instead of `savePage`.
- Keep `savePageAction` for actual page text/prompt/asset edits.

### Automated Acceptance Criteria

- Unit test or server-action-adjacent service test confirms selecting an illustration updates only `selectedIllustrationId` and preserves title/text/phonics/vocabulary/prompt.
- Test selecting an illustration from a different page throws.
- Test selecting an illustration from a different book throws.
- `pnpm test` exits 0.
- `pnpm lint` exits 0.

### Manual Acceptance Criteria

- Edit page text in the text area but do not save it.
- Select a different illustration thumbnail.
- Refresh the page.
- Confirm the illustration selection persisted, but the unsaved text edit did not.
- Save text explicitly and confirm the text then persists.

## Phase 7: Fix Asset Adjustment and Promotion Semantics

### Problem

Adjusting a character or setting image creates a new generation but also immediately updates the canonical reference image. The UI already has explicit "Use as Reference", so adjustment should append history first and promotion should be deliberate.

### Work

 - [complete] Update `generateCharacterImage` and `generateSettingImage`:
  - `mode: "generate"` creates a generation and may set it as reference if no reference exists or if explicitly requested.
  - `mode: "adjust"` creates a child generation with `parentGenerationId` but does not update `referenceImageUrl` or `latestImageGenerationId`.
 - [complete] Consider renaming `latestImageGenerationId` if it actually means "current reference generation id". If renaming is too broad, document its semantics and keep it as the current reference pointer.
- [complete] Add an optional `promote?: boolean` flag if needed for first-run behavior.
- Update UI copy:
  - "Generate" can say it sets the initial/current reference.
  - "Adjust" can say it creates a candidate.
  - "Use as Reference" is the only way to promote an adjusted candidate.
- Ensure page illustration generation uses the promoted/current reference only.

### Automated Acceptance Criteria

- Test `generateCharacterImage` with `mode: "adjust"`:
  - image generation count increases.
  - `parentGenerationId` points at previous reference generation.
  - character `referenceImageUrl` and `latestImageGenerationId` remain unchanged.
- Test `setCharacterReferenceImage` promotes the adjusted generation.
- Repeat equivalent tests for settings.
- Test page illustration prompt/reference collection uses the promoted generation, not merely the newest candidate.
- `pnpm test` exits 0.
- `pnpm lint` exits 0.

### Manual Acceptance Criteria

- Generate a character reference image.
- Add adjustment notes and click `Adjust`.
- Confirm the current reference image does not change.
- Click `Use as Reference` on the adjusted generation.
- Confirm the current reference image changes only after promotion.
- Generate a page illustration and confirm it uses the promoted reference.

## Phase 8: Strengthen Wizard and Page Generation Contracts

### Problem

The wizard can create pages, but the generation contract is too loose for a child-facing decodable book workflow.

### Work

- Make page generation schema stricter:
  - Require exactly or at least target page count according to chosen policy.
  - Require non-empty page text, title, illustration prompt, phonics array, and vocabulary array.
  - Require `characterIds` and `settingIds` to be known ids from the book world or empty.
- Sanitize generated ids and replace with app-owned ids where appropriate.
- Ensure generated `draft.pageOrder` matches generated pages.
- Add a retry or repair step for schema-valid but policy-invalid output:
  - wrong page count
  - unknown character/setting ids
  - empty text
  - severe decodability failures
- Record validation/repair outcomes in generation job output.

### Automated Acceptance Criteria

- Test page generation with unknown AI character ids and assert they are dropped or mapped only when a known id exists.
- Test page generation with fewer/more pages than target and assert the chosen policy is applied.
- Test generated `draft.pageOrder` equals the final generated page ids in order.
- Test severe decodability failures are captured in job output or validation summary.
- `pnpm test` exits 0.
- `pnpm lint` exits 0.

### Manual Acceptance Criteria

- Generate a wizard book with selected existing characters/settings.
- Confirm generated pages link only to those known assets or intentionally none.
- Confirm page count matches the selected target policy.
- Confirm the overview validation summary appears immediately after generation.
- Confirm the book is still editable after generation repair/validation warnings.

## Phase 9: End-to-End Manual Readiness Pass

### Work

- Run a complete local workflow with network/model access configured:
  - Create or select a world.
  - Create characters and settings.
  - Generate/promote reference images.
  - Generate a new book from the wizard with OG focus and vocabulary.
  - Review decodability warnings.
  - Edit and save page text.
  - Generate/select page illustrations.
  - Open reader.
  - Export PDF.
  - Create a release candidate version.
  - Restore a version and verify data integrity.
- Document any remaining limitations in `README.md` if they are intentional.

### Automated Acceptance Criteria

- `pnpm lint` exits 0.
- `pnpm test` exits 0.
- `pnpm build` exits 0.
- Migration status reports no pending migrations for the local store used during testing.

### Manual Acceptance Criteria

- The generated book can be read end-to-end in the web reader with text and illustrations.
- The exported PDF opens and contains the same current pages and selected illustrations.
- The validation UI clearly identifies any non-decodable words before the book is used with a child.
- Regenerating pages does not leave old pages visible anywhere.
- Adjusted asset images do not become canonical until explicitly promoted.
- No generation button gives a success toast without creating/updating the thing it claims to create/update.

## Suggested Implementation Order

1. Phase 1: Clean lint baseline.
2. Phase 2: Stale page deletion/reconciliation.
3. Phase 6: Narrow illustration-selection mutation.
4. Phase 7: Asset adjustment/promotion semantics.
5. Phase 5: Reader/PDF selected illustration rendering.
6. Phase 3: Decodability validation.
7. Phase 8: Stronger wizard/page contracts.
8. Phase 4: Persist real character/setting/illustration generation outputs.
9. Phase 9: End-to-end manual readiness pass.

The ordering intentionally fixes data correctness and mutation hazards before adding richer validation and export behavior.

## Completion Definition

This plan is complete when:

- Every phase's automated acceptance criteria pass.
- Every phase's manual acceptance criteria has been executed and noted.
- The app has a clean `pnpm lint`, `pnpm test`, and `pnpm build` baseline.
- The README describes the app honestly as OG-inspired with deterministic validation support, not as a certified curriculum replacement.
- The user can generate a book, review decodability, generate/select illustrations, read it in the browser, and export a matching PDF without stale data or misleading generation states.
