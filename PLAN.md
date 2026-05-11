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

### Task 1.1: Fix Current Lint Baseline [complete]

#### Scope

- Fixed the current `pnpm lint` errors that were blocking a clean quality gate.
- This completed task only records the existing progress; remaining lint hygiene is tracked separately.

### Task 1.2: Refactor BookStudio State Initialization [complete]

#### Scope

- Refactored `BookStudio` state initialization so it does not call `setState` synchronously inside an effect.
- Used a component-boundary initialization approach so book/draft changes do not rely on synchronous effect state.

### Task 1.3: Finish Lint Hygiene [complete]

#### Scope

- Remove unused imports and obsolete eslint-disable comments where possible.
- Replace `any` in migrations with explicit legacy payload helper types or `Record<string, unknown>` helpers.
- Rename the local `module` binding in migration discovery to avoid Next's `no-assign-module-variable` rule.
- Escape unescaped JSX quotes in the style library.
- Do not add new lint suppressions unless they include a specific reason and cannot be avoided pragmatically.

#### Acceptance Criteria

- `pnpm lint` exits 0.
- No new unexplained lint suppression comments are introduced.
- Migration code remains type-safe enough to describe legacy payloads without broad `any`.
- Style prompt snippets render with correct quote escaping.

#### Automated Testing

- Run `pnpm lint`.
- Run `pnpm test`.
- Run `pnpm build`.

#### Manual Testing

- Open the style library.
- Confirm style prompt snippets render correctly and do not show broken escaping.

### Task 1.4: Verify Book Editor State Switching [complete]

#### Scope

- Preserve the completed `BookStudio` state initialization fix.
- Verify that switching between books still hydrates the editor form from the selected book/draft.

#### Acceptance Criteria

- Switching between books does not show stale title, subtitle, summary, reading constraints, outline, or notes.
- The editor does not depend on synchronous `setState` inside an effect for initial form state.

#### Automated Testing

- Run `pnpm test`.
- Run `pnpm build`.

#### Manual Testing

- Open the book editor.
- Switch between books.
- Confirm the form shows the selected book's current title, subtitle, summary, reading constraints, outline, and notes.

## Phase 2: Prevent Stale Pages After Regeneration

### Task 2.1: Add Persistence Deletion Capability [complete]

#### Scope

- Added a deletion/tombstone capability to the persistence abstraction.
- This completed task establishes the primitive that later reconciliation and adapter verification depend on.

### Task 2.2: Reconcile Stale Pages After Regeneration [complete]

#### Scope

- Updated page regeneration so stale page records are reconciled away when the latest generated page set changes.
- This completed task records the behavior fix; persistence adapter coverage and exact snapshot assertions remain tracked below.

### Task 2.3: Preserve Tombstone Semantics Across Persistence Adapters [complete]

#### Scope

- Keep JSONL persistence support for tombstone records without corrupting migration records or revision history.
- Keep in-memory persistence behavior equivalent to JSONL deletion behavior.
- Keep repository `delete(id)` behavior and any `replaceForBook(bookId, pages)` or service helper used by generation.
- Ensure migration/index behavior ignores tombstoned latest records in `find` and `findAll`.

#### Acceptance Criteria

- Deleted entities do not appear in repository `find` or `findAll`.
- Deleted entities stay deleted after a JSONL store reload.
- Tombstones do not break migration records or revision history.

#### Automated Testing

- Add or keep a JSONL adapter test proving deleted entities do not appear in repository `findAll()` after process restart.
- Run `pnpm test`.
- Run `pnpm build`.

#### Manual Testing

- Not required beyond the end-to-end regeneration check in Task 2.4.

### Task 2.4: Reconcile Generated Pages Exactly to Latest Snapshot [complete]

#### Scope

- Keep `saveBookSnapshot` reconciliation so book pages match `snapshot.pages` exactly.
- Keep current pages upserted and omitted pages tombstoned.
- Ensure `draft.pageOrder` is aligned with the persisted page set after page generation.

#### Acceptance Criteria

- Saving a later snapshot with fewer or different page ids removes old pages from the canonical book snapshot.
- `bookSnapshot(bookId).pages` returns exactly the current generated pages in order.
- Old page routes are not linked and do not appear in editor, reader, or export flows.

#### Automated Testing

- Add or keep a unit test that creates a book with pages `page-1`, `page-2`, `page-3`, saves a later snapshot with only `page-a`, `page-b`, and asserts `bookSnapshot(bookId).pages` returns exactly `page-a`, `page-b`.
- Add or keep a generation service test where the AI mock returns fewer pages than before and assert stale pages are gone.
- Run `pnpm test`.
- Run `pnpm build`.

#### Manual Testing

- Generate a book with 8 pages.
- Change target page count to 4 and regenerate pages.
- Confirm the book editor, page studio routes, reader, and PDF export show only the 4 current pages.
- Confirm old page routes return not found or are no longer linked.

## Phase 3: Add Deterministic Decodability Validation

### Task 3.1: Add Deterministic Decodability Module [complete]

#### Scope

- Added `src/modules/decodability/` as the home for deterministic validation.
- This completed task establishes the module boundary; model completeness, generation hooks, and UI surfacing remain tracked below.

### Task 3.2: Complete the Validation Model [complete]

#### Scope

- Preserve the deterministic decodability module.
- Define a first-pass model that is honest and useful:
  - Normalize page text into words.
  - Track allowed focus patterns from book/page phonics.
  - Track explicit vocabulary/sight words.
  - Flag unknown words, unfocused advanced patterns, punctuation-only tokens, and repeated questionable forms.
  - Return a structured report with severity, word, reason, suggested action, and page id.
- Add or keep a small built-in baseline list appropriate for early readers, separated from sight/vocabulary words.
- Add or keep validation functions:
  - `validatePageDecodability(page, book)`
  - `validateBookDecodability(snapshot)`
  - `summarizeDecodability(report)`

#### Acceptance Criteria

- Validation is deterministic and can run without AI services.
- Reports identify the page, word, severity, reason, and suggested action.
- Explicit vocabulary/sight words are treated according to the configured policy.
- Proper names from selected characters/settings are either allowed or flagged with a distinct proper-noun reason according to the chosen policy.

#### Automated Testing

- Unit tests cover normalization, case handling, punctuation, contractions or apostrophes if supported, and repeated words.
- Unit tests cover a page using only allowed CVC short-a words passing when short-a is selected.
- Unit tests cover a long-vowel team word being flagged when only short-a is selected.
- Unit tests cover a configured sight/vocabulary word being allowed even if not decodable by the selected focus.
- Unit tests cover the chosen proper-noun policy.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Not required until validation is wired into generation and UI in Tasks 3.3 and 3.4.

### Task 3.3: Run Validation After Page Generation and Page Saves [complete]

#### Scope

- Persist validation reports either as derived data in generation job output or as a first-class lightweight record if the UI needs history.
- Prefer derived-on-read unless performance becomes a problem.
- Run validation automatically after the wizard pipeline.
- Run validation automatically after manual page saves.
- Do not block saving text; clearly mark "Needs review" when validation finds issues.

#### Acceptance Criteria

- Generated books have validation results available before manual review.
- Manually saved page edits refresh validation results.
- Validation failures do not prevent saving.
- Generation job output or derived snapshot data records validation/repair outcomes clearly enough for debugging.

#### Automated Testing

- Add a generation pipeline test asserting validation runs after generated pages are persisted.
- Add a page-save test asserting validation refreshes after text changes if the app has a suitable test seam.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Generate a wizard book.
- Confirm the overview includes a validation summary before manual review.
- Edit a page and save it.
- Confirm validation status updates after the save.

### Task 3.4: Surface Validation in Editor UI Without Polluting Child Reader [complete]

#### Scope

- Book overview shows pass/warning/error summary.
- Page studio shows flagged words with reasons.
- Reader/export pages can optionally show hidden metadata only in editor/debug contexts, not in the child-facing reader by default.

#### Acceptance Criteria

- Page studio clearly identifies flagged words and reasons.
- Book overview provides an accurate aggregate validation summary.
- Child-facing reader remains clean by default.
- Any debug/editor validation metadata is not shown in the default reader/export experience.

#### Automated Testing

- Add UI rendering tests if the project has or adds a React test setup; otherwise rely on decodability service tests and build coverage.
- Run `pnpm test`.
- Run `pnpm build`.

#### Manual Testing

- Create a short-a focused book and intentionally enter a page with words like `train` and `night`.
- Confirm page studio flags those words with clear reasons.
- Add `train` as vocabulary/sight word and confirm the warning changes or disappears according to policy.
- Confirm the reader still presents a clean child-facing reading view.

## Phase 4: Make Generation Buttons Persist Real Domain Data

### Task 4.1: Decide Generation Button Semantics [complete]

#### Scope

- Decided button semantics explicitly:
  - `Characters`: propose or create canonical character records for the book's world.
  - `Settings`: propose or create canonical setting records for the book's world.
  - `Illustrations`: generate actual page illustration records or be renamed to `Plan Illustration Prompts` if no images are generated.
- This completed task defines intended behavior; persistence and UI implementation remain tracked below.

### Task 4.2: Persist Generated Characters and Settings as Canonical World Assets [complete]

#### Scope

- Normalize AI-generated character records to world-scoped `Character` entities.
- Normalize AI-generated setting records to world-scoped `Setting` entities.
- Preserve existing selected records where possible instead of duplicating by name.
- Avoid accepting AI-supplied arbitrary ids unless sanitized or replaced with app-generated ids.
- Add job output that maps generated suggestions to persisted ids.
- Update UI labels and toast messages so they describe what was actually created or updated.

#### Acceptance Criteria

- Character generation creates or updates canonical `Character` records for the book world.
- Setting generation creates or updates canonical `Setting` records for the book world.
- Existing selected records are reused where appropriate.
- AI-supplied ids cannot overwrite or collide with records from another world.
- Job output maps generated suggestions to persisted ids.
- UI success messages do not imply unpersisted work was saved.

#### Automated Testing

- Add tests for character generation that mock structured output and assert canonical `Character` records are upserted with the book world id.
- Add tests for setting generation that mock structured output and assert canonical `Setting` records are upserted with the book world id.
- Add tests that AI-supplied ids are not trusted when they conflict with existing records from another world.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Click `Characters` in the book editor.
- Confirm new/proposed characters appear in the world asset library and in the wizard cast list for that world.
- Click `Settings`.
- Confirm settings appear in the world asset library and wizard cast list.
- Confirm repeated clicks do not create obvious duplicates for the same named character/setting without user intent.

### Task 4.3: Make Illustration Generation Button Honest [complete]

#### Scope

- Implement one of these explicit behaviors:
  - Generate actual page illustration records for selected/all pages.
  - Remove or disable the button until real illustration generation is feasible.
  - Rename it to `Plan Illustration Prompts` if it only produces prompts.
- If generating illustrations, call `generatePageIllustration` for target pages.
- If generating all illustrations, run in a controlled sequence with progress/job records and local fallback behavior.
- Update UI labels and toast messages to match the implemented behavior.

#### Acceptance Criteria

- The illustration generation action creates real `Illustration` records, or the UI no longer offers a misleading generation action.
- Created illustration records are associated with the intended pages.
- Bulk generation reports progress or job output clearly.
- Toasts and labels describe the actual result.

#### Automated Testing

- Add tests for illustrations generation that assert `Illustration` records are created for target pages, or assert the button is disabled/removed if generation is intentionally deferred.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Click `Illustrations`.
- Confirm the result is either real generated page illustrations visible in page studio or the UI no longer offers a misleading generation action.

## Phase 5: Render Selected Illustrations in Reader and PDF

### Task 5.1: Add Deterministic Selected Illustration Resolution

#### Scope

- Extend `BookSnapshot` or export helpers with page-to-selected-illustration resolution.
- Resolve selected illustrations deterministically:
  - Use `page.selectedIllustrationId` when it points to a valid illustration for that page.
  - Fall back to latest generated illustration for that page.
  - Fall back to no image/placeholder.
- Add graceful behavior for missing files.

#### Acceptance Criteria

- Selected id wins over latest generated illustration.
- Missing selected id falls back to latest generated illustration.
- Pages with no usable image return `undefined` or a documented placeholder.
- Missing image files do not crash reader or PDF rendering.

#### Automated Testing

- Add a unit test for selected illustration resolution.
- Cover selected id winning over latest.
- Cover missing selected id falling back to latest.
- Cover no image returning undefined.
- Run `pnpm test`.

#### Manual Testing

- Generate two illustrations for one page.
- Select the older one.
- Confirm the resolver-backed UI paths use the selected older illustration in Tasks 5.2 and 5.3.

### Task 5.2: Show Selected Illustrations in the Reader

#### Scope

- Update reader page cards to show selected illustrations.
- Use accessible alt text.
- Preserve a clean child-facing reading view.
- Handle missing files gracefully.

#### Acceptance Criteria

- Reader shows the selected illustration for each page when one exists.
- Reader falls back predictably when no illustration exists.
- Images have useful alt text.
- Missing image files do not crash the reader.

#### Automated Testing

- Add a reader/rendering test if the project has or adds a React test setup; otherwise cover the resolver and build at minimum.
- Run `pnpm test`.
- Run `pnpm build`.

#### Manual Testing

- Generate two illustrations for one page.
- Select the older one.
- Open the reader.
- Confirm the selected older illustration appears.
- Delete or temporarily move the underlying generated image file.
- Confirm the reader fails gracefully rather than crashing.

### Task 5.3: Include Selected Illustrations in PDF Export

#### Scope

- Update PDF rendering to include images.
- If `@react-pdf/renderer` cannot fetch internal asset URLs reliably, resolve `imagePath` to local bytes/data URI before rendering.
- Update booklet layout so illustrations and text fit a child-readable format.
- Handle missing files gracefully.

#### Acceptance Criteria

- PDF export includes the same selected illustration shown in the reader.
- PDF layout remains readable with both image and text.
- Missing image files do not crash PDF export.

#### Automated Testing

- Add a PDF rendering test or snapshot-smoke test with a local generated asset.
- Assert `renderBookPdfBuffer` produces a non-empty PDF without throwing.
- Run `pnpm test`.
- Run `pnpm build`.

#### Manual Testing

- Generate two illustrations for one page.
- Select the older one.
- Download/open the PDF.
- Confirm the selected older illustration appears.
- Delete or temporarily move the underlying generated image file.
- Confirm PDF export fails gracefully rather than crashing.

## Phase 6: Make Illustration Selection a Narrow Mutation

### Task 6.1: Add Dedicated Illustration Selection Action [complete]

#### Scope

- Added a dedicated `selectPageIllustrationAction`.
- This completed task establishes the narrow mutation entrypoint; validation, revalidation, and regression coverage remain tracked below.

### Task 6.2: Keep Illustration Selection Narrow and Validated

#### Scope

- Keep the dedicated `selectPageIllustrationAction` schema:
  - `bookId`
  - `pageId`
  - `illustrationId`
- Validate that the page belongs to the book.
- Validate that the illustration belongs to the page.
- Update only `selectedIllustrationId` and `updatedAt`.
- Revalidate the book, reader, page studio, and PDF route.
- Keep `PageStudio` thumbnails wired to this action instead of `savePage`.
- Keep `savePageAction` for actual page text/prompt/asset edits.

#### Acceptance Criteria

- Selecting an illustration cannot persist unrelated unsaved page edits.
- Selecting an illustration from another page throws.
- Selecting an illustration from another book throws.
- Route revalidation covers the book, reader, page studio, and PDF route.

#### Automated Testing

- Add or keep a unit test or server-action-adjacent service test confirming selection updates only `selectedIllustrationId` and preserves title/text/phonics/vocabulary/prompt.
- Add or keep a test that selecting an illustration from a different page throws.
- Add or keep a test that selecting an illustration from a different book throws.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Edit page text in the text area but do not save it.
- Select a different illustration thumbnail.
- Refresh the page.
- Confirm the illustration selection persisted, but the unsaved text edit did not.
- Save text explicitly and confirm the text then persists.

## Phase 7: Fix Asset Adjustment and Promotion Semantics

### Task 7.1: Split Generate and Adjust Image Semantics [complete]

#### Scope

- Updated `generateCharacterImage` and `generateSettingImage` to distinguish `mode: "generate"` from `mode: "adjust"`.
- `mode: "adjust"` creates a child generation with `parentGenerationId` and does not update `referenceImageUrl` or `latestImageGenerationId`.

### Task 7.2: Clarify Reference Promotion Controls [complete]

#### Scope

- Considered and documented or intentionally retained `latestImageGenerationId` semantics.
- Added an optional `promote?: boolean` flag if needed for first-run behavior.
- This completed task records the service-level promotion controls; remaining UI copy and downstream reference usage are tracked below.

### Task 7.3: Finish Asset Generation and Promotion UI Semantics

#### Scope

- Update UI copy:
  - `Generate` can say it sets the initial/current reference.
  - `Adjust` can say it creates a candidate.
  - `Use as Reference` is the only way to promote an adjusted candidate.
- Ensure page illustration generation uses the promoted/current reference only.

#### Acceptance Criteria

- Adjusted character images do not become canonical until explicitly promoted.
- Adjusted setting images do not become canonical until explicitly promoted.
- `Use as Reference` promotes the selected adjusted generation.
- Page illustration prompts/reference collection use the promoted generation, not merely the newest candidate.
- UI copy distinguishes reference generation from candidate adjustment.

#### Automated Testing

- Test `generateCharacterImage` with `mode: "adjust"`:
  - image generation count increases.
  - `parentGenerationId` points at previous reference generation.
  - character `referenceImageUrl` and `latestImageGenerationId` remain unchanged.
- Test `setCharacterReferenceImage` promotes the adjusted generation.
- Repeat equivalent tests for settings.
- Test page illustration prompt/reference collection uses the promoted generation, not merely the newest candidate.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Generate a character reference image.
- Add adjustment notes and click `Adjust`.
- Confirm the current reference image does not change.
- Click `Use as Reference` on the adjusted generation.
- Confirm the current reference image changes only after promotion.
- Generate a page illustration and confirm it uses the promoted reference.

## Phase 8: Strengthen Wizard and Page Generation Contracts

### Task 8.1: Enforce Page Generation Schema and Identity Rules

#### Scope

- Make page generation schema stricter:
  - Require exactly or at least target page count according to chosen policy.
  - Require non-empty page text, title, illustration prompt, phonics array, and vocabulary array.
  - Require `characterIds` and `settingIds` to be known ids from the book world or empty.
- Sanitize generated ids and replace with app-owned ids where appropriate.
- Ensure generated `draft.pageOrder` matches generated pages.

#### Acceptance Criteria

- Generated pages satisfy the selected page-count policy.
- Generated pages have non-empty text, title, illustration prompt, phonics, and vocabulary fields.
- Generated `characterIds` and `settingIds` reference known world assets or are removed.
- Generated page ids are app-owned and safe to persist.
- `draft.pageOrder` equals the final generated page ids in order.

#### Automated Testing

- Test page generation with unknown AI character ids and assert they are dropped or mapped only when a known id exists.
- Test page generation with fewer/more pages than target and assert the chosen policy is applied.
- Test generated `draft.pageOrder` equals the final generated page ids in order.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Generate a wizard book with selected existing characters/settings.
- Confirm generated pages link only to those known assets or intentionally none.
- Confirm page count matches the selected target policy.

### Task 8.2: Repair or Report Policy-Invalid Generated Output

#### Scope

- Add a retry or repair step for schema-valid but policy-invalid output:
  - wrong page count
  - unknown character/setting ids
  - empty text
  - severe decodability failures
- Record validation/repair outcomes in generation job output.

#### Acceptance Criteria

- Policy-invalid generated output is repaired, retried, or clearly reported.
- Severe decodability failures are captured in job output or validation summary.
- The book remains editable after repair/validation warnings.
- Repair behavior does not silently hide data loss or discarded AI output.

#### Automated Testing

- Test severe decodability failures are captured in job output or validation summary.
- Add tests for wrong page count, unknown asset ids, and empty text repair/report paths where practical.
- Run `pnpm test`.
- Run `pnpm lint`.

#### Manual Testing

- Generate a wizard book with selected existing characters/settings.
- Confirm the overview validation summary appears immediately after generation.
- Confirm the book is still editable after generation repair/validation warnings.

## Phase 9: End-to-End Manual Readiness Pass

### Task 9.1: Run Full Local Workflow

#### Scope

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

#### Acceptance Criteria

- The generated book can be read end-to-end in the web reader with text and illustrations.
- The exported PDF opens and contains the same current pages and selected illustrations.
- The validation UI clearly identifies any non-decodable words before the book is used with a child.
- Regenerating pages does not leave old pages visible anywhere.
- Adjusted asset images do not become canonical until explicitly promoted.
- No generation button gives a success toast without creating/updating the thing it claims to create/update.
- Migration status reports no pending migrations for the local store used during testing.

#### Automated Testing

- Run `pnpm lint`.
- Run `pnpm test`.
- Run `pnpm build`.
- Run `pnpm migrate:status`.

#### Manual Testing

- Execute the full workflow listed in scope.
- Record any failures with reproduction steps.

### Task 9.2: Document Intentional Remaining Limitations

#### Scope

- Document any remaining limitations in `README.md` if they are intentional.
- Keep the product description honest about OG-inspired support and deterministic validation.

#### Acceptance Criteria

- README describes the app honestly as OG-inspired with deterministic validation support, not as a certified curriculum replacement.
- Any intentionally deferred limitations are documented clearly enough for a future maintainer or user.

#### Automated Testing

- Run `pnpm lint`.
- Run `pnpm build`.

#### Manual Testing

- Read the README from a new-user perspective.
- Confirm setup, generation, validation, reader, export, and known-limitation guidance are accurate.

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
