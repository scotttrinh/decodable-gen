# ExecPlan

1. Scaffold the app from scratch with deterministic commands, not hand-built starter files.
   - `pnpm init`
   - `pnpm dlx create-next-app@latest . --ts --eslint --tailwind --app --src-dir --import-alias "@/*" --use-pnpm --yes`
   - `pnpm dlx shadcn@latest init --defaults --yes`
   - `pnpm add ai @ai-sdk/vercel @react-pdf/renderer pdf-lib zod nanoid date-fns`
   - Add the shadcn components we actually need after the shell is in place: `button`, `input`, `textarea`, `dialog`, `dropdown-menu`, `tabs`, `table`, `toast`, `separator`, `badge`, `select`, `sheet`.

2. Build a server-side JSONL content store.
   - Store data on the server filesystem, not in browser storage.
   - Use append-only JSONL for canonical records, plus small index files for fast lookup.
   - Model drafts separately from immutable versions.
   - Keep reusable asset types separate: books, book versions, chapters/pages, characters, settings, page illustrations, generation jobs.
   - Add explicit references so a page can point at a character asset and a setting asset for continuity.

3. Create the CMS workflow.
   - Main workspace: book list, book editor, generation controls, asset library, version history.
   - Editing surfaces: outline, page text, phonics constraints, vocabulary review, illustration prompts, export settings.
   - Version actions: create draft from version, compare versions, restore version, lock release candidates.
   - Drafts should be the active mutable state; versions should be snapshots the user can revert to.

4. Implement the decodable-book generation pipeline with AI SDK + AI Gateway.
   - Use the AI SDK as the only model abstraction layer.
   - Route all model calls through Vercel AI Gateway.
   - Separate generation steps:
     - book spec and reading-level constraints
     - outline and page plan
     - character sheets
     - setting sheets
     - page text
     - page illustration prompts
     - final illustration generation
   - Keep character and setting generation reusable across books.
   - Store the prompt, model, parameters, and output for every generation step so the user can inspect or rerun them.

5. Add PDF and web export.
   - Web export should render the book as normal Next.js pages for reading and review.
   - PDF export should produce print-ready output sized for saddle-stitch binding.
   - Build 2-up imposition so pages land in booklet order for stapling through the middle.
   - Include trim/bleed-safe layout rules and a predictable page size pipeline.
   - Generate the PDF from the same canonical book model so web and print stay in sync.

6. Make the UI feel like a practical CMS, not a marketing site.
   - Use shadcn with a more colorful, square visual treatment.
   - Favor dense, readable editor layouts, not oversized cards.
   - Use split panes, tabs, tables, drawers, and dialogs for workflow speed.
   - Keep the writing view central and the asset/version views one click away.

7. Verify the important paths before calling it done.
   - Unit tests for JSONL persistence, draft/version behavior, and booklet page ordering.
   - Integration tests for create/edit/generate/export flows.
   - Render checks for PDF output and a sample book with character and setting reuse.
   - Smoke test the local app with a dev server after scaffolded implementation.

I found an empty workspace, so this plan starts from a clean Next.js scaffold.

Current stable references used:
- Next.js latest stable: https://www.npmjs.com/package/next
- AI SDK latest stable: https://www.npmjs.com/package/ai
- AI Gateway docs: https://vercel.com/docs/ai-gateway/
- shadcn CLI docs: https://ui.shadcn.com/docs/cli

At the time of planning, the stable package line-up was Next.js `15.5.3`, `ai` `5.0.34`, `@ai-sdk/vercel` `1.0.15`, and `shadcn` `3.2.1`.
