# Work Log

## 2026-05-11

- Started Task 3.4 validation UI surfacing in `PLAN.md`; checking the existing book overview, page studio, reader, and export paths so validation appears in editor contexts without leaking into the child-facing reader/PDF.
- Completed Task 3.4 by passing derived decodability reports into Book Studio and Page Studio, adding editor-only summary/finding panels, and keeping reader/PDF output unchanged.
- Verified the Task 3.4 change with `pnpm test 'src/app/books/[bookId]/pages/[pageId]/page.test.ts'`, `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started Task 3.3 validation refresh after generation and page saves in `PLAN.md`; checking the current derived decodability path so generated snapshots and manual saves expose fresh validation status without blocking edits.
- Completed Task 3.3 by recording post-persist decodability summaries/findings in completed pages-generation job output and adding regression coverage that manual page saves refresh derived validation on the next snapshot read.
- Verified the Task 3.3 change with `pnpm test src/modules/generation/service.test.ts`, `pnpm test src/modules/workspace/workspace.test.ts`, `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started Task 3.2 validation-model completion in `PLAN.md`; checking the existing deterministic decodability module against the required report shape, word normalization, repeated-token handling, explicit vocabulary policy, and proper-name policy before tightening tests or implementation.
- Tightened proper-name validation so only page-selected character and setting names are allowed automatically; known but unselected world asset names now produce explicit `proper-noun` findings.
- Added decodability tests for selected character/setting allowances and unselected proper-noun findings, and verified the focused suite with `pnpm test src/modules/decodability/service.test.ts`.
- Completed Task 3.2 after verifying `pnpm lint`, `pnpm test`, and `pnpm build`; no manual testing was required for this validation-model-only task.
- Started Task 2.4 exact generated-page reconciliation in `PLAN.md`; checking existing reconciliation behavior and tightening any missing coverage for canonical snapshots, draft page order, and old page visibility.
- Tightened the page studio route to resolve pages from `bookSnapshot(bookId).pages` instead of the global workspace page list, so stale or cross-book page URLs are not renderable after reconciliation.
- Added a Page Studio route regression test for stale page ids that still appear in the broader workspace page list but are no longer in the canonical book snapshot.
- Completed Task 2.4 after verifying `pnpm test 'src/app/books/[bookId]/pages/[pageId]/page.test.ts' src/modules/workspace/workspace.test.ts src/modules/generation/service.test.ts`, `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started Task 2.3 tombstone semantics across persistence adapters in `PLAN.md`; checking JSONL reload, in-memory delete behavior, and migration/index handling before adding focused regression coverage.
- Updated JSONL indexing so tombstoned records are removed from active ids while their latest revision remains tracked, and made the page book-id migration skip deleted page tombstones.
- Added adapter regression coverage for JSONL `find`/`findAll` after reload, in-memory delete parity, revision history, active index ids, and migration tombstone handling.
- Completed Task 2.3 after verifying `pnpm test src/data/adapters/jsonl/adapter.test.ts`, `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started Task 1.4 book editor state switching verification in `PLAN.md`; checking the current keyed `BookStudio` draft panel behavior and adding focused regression coverage if the existing tests only cover the initializer helper.
- Added an explicit `createBookStudioDraftPanelKey` helper and regression tests proving selected book and draft changes produce distinct remount keys, so the overview form rehydrates from the newly selected book/draft instead of retaining stale local state.
- Completed Task 1.4 after verifying `pnpm test src/components/book-studio-state.test.ts`, `pnpm test`, `pnpm build`, and `pnpm lint` all pass.
- Started Task 1.3 lint hygiene in `PLAN.md`; checking the current lint baseline before making targeted cleanup changes.
- Completed Task 1.3 lint hygiene after confirming the current baseline is clean with `pnpm lint`, `pnpm test`, and `pnpm build`; no source changes were needed because the acceptance criteria were already satisfied.
- Marked the next incomplete ExecPlan item in `PLAN.md` as in progress: Phase 4's generation-button semantics decision.
- Completed the Phase 4 generation-button semantics item by making character and setting generation upsert canonical world assets, changing the illustration run into prompt planning that updates draft illustration notes, and renaming the book-studio button label to match.
- Verified the change with `pnpm test src/modules/generation/service.test.ts`, `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started the Phase 7 promotion-flag item in `PLAN.md` and am adding an explicit `promote` option so generated reference images can stay candidate-only unless promotion is intended.
- Wired `promote` through the canon generation service, server actions, and asset studio so first-run generates still establish a reference while later generates can stay as candidates.
- Added regression tests covering non-promoting generate calls for both characters and settings.
- Verified the promotion-flag change with `pnpm test src/modules/canon/service.test.ts`, `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started the Phase 7 image-reference naming item in `PLAN.md` and am renaming the canon field to better reflect that it stores the current reference generation, while keeping backward compatibility for existing JSONL data.
- Completed the Phase 7 image-reference naming item by introducing `referenceImageGenerationId` as the canonical field, keeping `latestImageGenerationId` as a legacy alias, and updating generation/page-illustration code plus migration and seed data to preserve compatibility.
- Verified the change with `pnpm test src/modules/canon/service.test.ts src/modules/generation/page-illustration.test.ts`, `pnpm lint`, `pnpm test`, and `pnpm build`.
- Replaced the alias-based compatibility layer with a real migration: added `20260511123000_reference_image_generation_id`, removed `latestImageGenerationId` from runtime schemas/services, and ran `pnpm migrate:up` so the local `.data` store now stores only `referenceImageGenerationId`.
- Confirmed the migration is applied with `pnpm migrate:status`.

## 2026-05-10

- Completed the Phase 7 asset adjustment/promotion semantics item by making `adjust` leave the canonical reference untouched, keeping the current reference pointer stable until explicit promotion, and adding regression tests for character, setting, and page illustration reference selection.
- Verified the change with `pnpm test`, `pnpm lint`, and `pnpm build`.
- Started the Phase 7 asset adjustment/promotion semantics item in `PLAN.md`; the current code still promotes adjusted character and setting generations to the canonical reference, so I’m tightening that behavior next.
- Started the Phase 6 illustration-selection item in `PLAN.md` and am splitting thumbnail selection into a narrow mutation so it no longer saves unrelated page edits.
- Completed the Phase 6 illustration-selection item by adding `selectPageIllustrationAction`, wiring `PageStudio` thumbnails to it, and covering the narrow-mutation and guardrail cases in workspace tests.
- Verified the change with `pnpm test src/modules/workspace/workspace.test.ts`, `pnpm test`, `pnpm lint`, and `pnpm build`.
- Completed the Phase 3 decodability validation module by adding deterministic page/book validation, derived summaries on `workspace.bookSnapshot()`, and editor/page header badges for visibility.
- Added regression tests for short-a CVC passes, long-vowel team warnings, punctuation/repetition handling, sight-word and proper-name allowances, and book-level summary aggregation.
- Verified the change with `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started the Phase 3 decodability validation module in `PLAN.md` and am adding a deterministic first-pass validator with derived book-level summaries.
- Marked the Phase 1 `BookStudio` state refactor as in progress and started splitting the editor form into a keyed child so switching books does not leave stale draft fields behind.
- Completed the `BookStudio` state refactor by moving the draft form state into a keyed child component and extracting a testable state initializer helper.
- Verified the refactor with `pnpm lint`, `pnpm test`, and `pnpm build`.
- Started the next Phase 2 stale-page reconciliation item in `PLAN.md`.
- Added regression coverage for page regeneration that returns fewer pages and verified stale pages are removed from the book snapshot and persisted store.
- Marked the Phase 2 stale-page reconciliation item complete in `PLAN.md`.
- Verified `pnpm test`, `pnpm lint`, and `pnpm build` all pass after the regression coverage landed.
- Marked the stale-page regeneration issue as started in `PLAN.md`.
- Added tombstone-aware record deletion to the persistence layer.
- Updated book snapshot persistence to delete omitted pages and realign `draft.pageOrder`.
- Updated workspace snapshot reads to honor the stored page order for a book.
- Added regression coverage for exact page reconciliation and JSONL delete persistence.
- `pnpm test` passes.
- `pnpm lint` still reports pre-existing unrelated issues in `book-studio`, `style-library`, migrations, and a few test/helper files; this pass did not attempt to clear the whole baseline.
- Marked the first ExecPlan issue complete in `PLAN.md`.
- Started the Phase 1 lint-baseline item in `PLAN.md`.
- Completed the Phase 1 lint-baseline item by removing the remaining lint errors and warnings in the touched files.
- Verified `pnpm lint`, `pnpm test`, and `pnpm build` all pass.
