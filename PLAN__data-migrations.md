# ExecPlan: Data Migrations

## Objective

Replace the ad-hoc, read-time normalization logic in
`src/data/adapters/jsonl/migrations.ts` (the `normalizeRecords` self-healer)
and the per-repository `Migrator` parse-time shim with a proper, versioned
data-migration system.

After this lands:

- Every change to a stored payload's shape is captured in a discrete
  migration file with `up` and `down` functions.
- Applied-migration state lives **inside** the JSONL store itself as
  records of a new `migration` entity type (so the migration tracking
  schema is itself migratable through the same mechanism).
- Migrations are run explicitly through `pnpm run` scripts (dev-only,
  not part of the Next.js runtime).
- The adapter's read path stops mutating data on the fly; what's on disk
  must already match the latest schema, otherwise the app refuses to
  start with a clear error pointing the dev at the migration CLI.
- Each `up` / `down` writes a timestamped backup of the store before
  running, so an aborted or buggy migration can be recovered.

## Why This Change

Today the JSONL adapter does two things every time it reads:

1. `normalizeRecords` (in `migrations.ts`) sweeps every record and
   reshapes legacy payloads back into current schema (`backfillWorldId`,
   `backfillVersionPayload`, the legacy `assetProject` splitter, etc.).
2. Each repository can pass a `Migrator` to `createRecordRepository`
   which re-shapes the payload at parse time before it hits the zod
   schema.

This is convenient for one-off backwards-compatibility fixes, but as the
schema evolves it has serious downsides:

- **No history.** There's no record of which transformations have been
  applied to a given store, only a pile of branching code that runs
  forever.
- **No rollback.** Every transformation is one-way. If a deploy
  introduces a bad migration, there's no clean path back.
- **Performance + correctness drift.** The transforms run on every
  read, even after every record has been rewritten. A subtle bug in a
  transform silently corrupts data on the next save.
- **No source of truth.** `normalizeRecords` mixes "I'm bridging legacy
  v1 payloads" with "I'm enforcing invariants on the latest shape," and
  there's no clear seam between the two.

A versioned migration system fixes all of this: stored data on disk is
expected to already match the live schema; structural changes happen at
explicit, named, reversible points in time.

## Scope

### In scope

- New `src/data/migrations/` directory containing migration files named
  `YYYYMMDDHHMMSS_<slug>.ts`.
- New runtime piece: a `MigrationRunner` that loads migration files via
  filesystem glob, determines applied state from the JSONL store, and
  applies pending migrations (or rolls back the most recent one).
- New `migration` entity type added to `entityTypes` in
  `src/data/adapters/types.ts`. Records of this type capture
  apply/rollback events for each migration.
- New `pnpm run` scripts (`migrate:status`, `migrate:up`, `migrate:down`,
  `migrate:create`) backed by a tiny CLI under `scripts/migrate.ts`.
- Backup-before-mutation: every `up` / `down` run copies
  `.data/records.jsonl` (and `.data/index.json`) to
  `.data/backups/<timestamp>-<direction>/` before writing.
- A first concrete migration `<timestamp>_legacy_normalize.ts` that
  bundles everything `normalizeRecords` currently does into a single
  `up` (and a best-effort `down`).
- Removal of `normalizeRecords` from the read path and removal of the
  per-repository `Migrator` parameter from `createRecordRepository`.
- Adapter-open-time guard that asserts every known migration is applied;
  if not, throw a clear error instructing the developer to run
  `pnpm run migrate:up`.

### Out of scope

- Multi-store / multi-tenant migration handling. There is exactly one
  local JSONL store today.
- Online migrations (running while the app serves traffic). The CLI is
  invoked from a dev shell.
- Automatic migration application during `next dev` / `next build`.
  The dev runs migrations explicitly.
- Fixture-based unit tests for individual migrations. (Per request.)
- Migration of attachments / files outside the JSONL store.

## Design

### File layout

```
src/data/
  adapters/
    jsonl/
      adapter.ts          # read path stops calling normalizeRecords
      migrations.ts       # DELETED (logic moves to first migration)
      repository.ts       # Migrator type and parameter removed
      paths.ts
  migrations/
    index.ts              # discovery via filesystem glob, exports sorted list
    types.ts              # Migration type, MigrationContext type
    runner.ts             # apply/rollback/status logic, backup helper
    20260508120000_legacy_normalize.ts
scripts/
  migrate.ts              # CLI entry: status | up | down | create
.data/
  records.jsonl           # now contains "migration" entity records too
  index.json
  backups/
    20260508T120000Z-up/
      records.jsonl
      index.json
```

### Migration file shape

Each migration file is a TypeScript module:

```ts
// src/data/migrations/20260508120000_legacy_normalize.ts
import type { Migration } from "@/data/migrations/types"

export const migration: Migration = {
  id: "20260508120000_legacy_normalize",
  description: "Fold legacy on-read normalization into a real migration.",
  up(records) {
    // returns the new JsonlRecord[]
  },
  down(records) {
    // returns the inverse JsonlRecord[]
  },
}
```

Conventions:

- File name and `id` must match (`<id>.ts`). The runner verifies this.
- `id` is `YYYYMMDDHHMMSS_<slug>`, ASCII, snake_case slug. The numeric
  prefix is the canonical sort key — alphabetic sort is correct.
- `up` and `down` are pure functions of `JsonlRecord[] -> JsonlRecord[]`.
  They must NOT do I/O. The runner handles read/write/backup.
- `down` is best-effort. If a migration is genuinely irreversible the
  author can throw with a clear message, and the CLI surfaces it.

### Discovery

`src/data/migrations/index.ts` uses `node:fs.readdirSync` against
`src/data/migrations/`, filters files matching
`/^\d{14}_[a-z0-9_]+\.ts$/`, dynamically imports each, and exports a
sorted array. This module is dev-only and only ever loaded by the CLI
and the adapter-startup guard, never by the Next.js runtime bundle.

If a file's exported `migration.id` doesn't match its filename, throw at
load time. If two files share an id prefix, throw.

### Tracking applied state — inside the JSONL

A new entity type `migration` joins the existing `entityTypes` enum.
Records look like:

```jsonc
{
  "entityType": "migration",
  "entityId": "20260508120000_legacy_normalize",
  "revision": 1,
  "timestamp": "2026-05-08T12:00:01.000Z",
  "payload": { "direction": "up" }
}
```

A subsequent rollback appends:

```jsonc
{
  "entityType": "migration",
  "entityId": "20260508120000_legacy_normalize",
  "revision": 2,
  "timestamp": "2026-05-08T12:05:00.000Z",
  "payload": { "direction": "down" }
}
```

Effective applied state = for each migration id, look at the most
recent `migration` record; if `direction === "up"`, the migration is
considered applied. If absent or `direction === "down"`, it is pending.

This keeps everything in the append-only log, lets us use the same
runner to migrate the migration-tracking schema itself in the future
(e.g., we could later add fields to the payload via a new migration),
and avoids a second sidecar file.

### Runner behavior

The runner exposes three operations:

- **`status()`** — returns ordered `{ id, applied, appliedAt | null }`.
- **`up({ to? })`** — finds all migrations whose id is `> latestApplied`
  (or `<= to` if `to` provided), applies them in order:
  1. Backup `records.jsonl` and `index.json` to
     `.data/backups/<UTC-iso>-up/`.
  2. For each pending migration, in order:
     - Load current records from disk.
     - Run `migration.up(records)`.
     - Append a `migration` record `{ direction: "up" }` to the result.
     - Rewrite `records.jsonl` with the new array (and rebuild
       `index.json`).
  3. Stop and surface the error on first throw — partial progress is
     preserved on disk, but a single backup at the start of the run is
     enough to recover.
- **`down({ steps = 1 })`** — applies the last `steps` applied
  migrations in reverse:
  1. Backup as above to `<timestamp>-down/`.
  2. For each, load records, run `migration.down`, append a
     `migration` record `{ direction: "down" }`, rewrite the store.

The runner reuses the existing `createJsonlAdapter` for low-level
reads and writes, except it bypasses the schema-version guard (see
below) and does not run `normalizeRecords` (which will be deleted).

### Adapter changes

`src/data/adapters/jsonl/adapter.ts`:

- Stop calling `normalizeRecords`. `readRecords()` returns raw records
  parsed from disk, full stop.
- On first call to `readRecords()` (lazy, memoized for the lifetime of
  the adapter instance), run a **schema-version guard**:
  - Load the migration registry.
  - Compute applied set from `migration` records currently on disk.
  - If any registered migration is not applied, throw
    `MigrationsPendingError` with a message naming the pending
    migrations and pointing at `pnpm run migrate:up`.
  - In CLI mode (the `migrate.ts` script sets a flag on the adapter
    factory: `createJsonlAdapter({ skipMigrationGuard: true })`), the
    guard is bypassed so the runner itself can read pre-migration
    state.
- `appendRecord` rejects records with `entityType === "migration"`
  unless an `internal: true` flag is passed. Only the runner uses that
  flag; domain code cannot accidentally write migration records.

`src/data/adapters/jsonl/repository.ts`:

- Drop the `Migrator` type and the `migrate` parameter on
  `createRecordRepository`. The new contract is: payload on disk
  matches schema. If `schema.parse` fails, that's a real bug, not a
  legacy artifact.
- All call sites that currently pass `migrate: backfillWorldId` etc.
  drop those arguments.

`src/data/adapters/types.ts`:

- Add `"migration"` to `entityTypes`.

### CLI: `scripts/migrate.ts`

Run via `pnpm exec tsx scripts/migrate.ts <command> [...args]`. Commands:

- `status` — prints a table of `id | applied | appliedAt`.
- `up [--to <id>]` — applies pending migrations up to (and including)
  `<id>`, or all pending if omitted.
- `down [--steps N]` — rolls back the last N applied migrations
  (default 1).
- `create <slug>` — scaffolds a new
  `src/data/migrations/<timestamp>_<slug>.ts` file with a stub `up` and
  `down` and the matching `id` constant.

Wired up in `package.json`:

```json
{
  "scripts": {
    "migrate:status": "tsx scripts/migrate.ts status",
    "migrate:up": "tsx scripts/migrate.ts up",
    "migrate:down": "tsx scripts/migrate.ts down",
    "migrate:create": "tsx scripts/migrate.ts create"
  }
}
```

`tsx` is added as a devDependency so the dev-only script can run TS
directly without a build step.

### Backups

`scripts/migrate.ts` and `runner.ts` write backups to
`.data/backups/<UTC-iso>-<direction>/` containing copies of
`records.jsonl` and `index.json`. The directory is created
synchronously before any writes; if backup creation fails, the run
aborts before mutating the store. We do not auto-prune backups for
now.

`.gitignore` already covers `.data/`, but verify and add
`.data/backups/` explicitly if needed.

### The first migration: `legacy_normalize`

The single biggest piece of mechanical work is moving the existing
`normalizeRecords` body into the first migration's `up` and writing a
plausible `down`.

`up`:

- Drop `chapter` and `assetProjectVersion` records.
- Split each `assetProject` into a `Character`/`Setting` plus an
  `imageGeneration` (current `normalizeLegacyAssetProject`).
- Backfill `worldId` everywhere (`backfillWorldId` semantics).
- Reshape `version` records (`backfillVersionPayload`).
- Reshape `generationJob`, `page`, `book`, `draft`, `character`,
  `setting`, `imageGeneration` records to the current canonical form.

`down`:

- Best-effort reverse where possible: e.g., re-fold a `Character` +
  matching `imageGeneration` back into an `assetProject` shell;
  re-introduce empty `chapter` lists on drafts.
- For genuinely lossy moves (we dropped `chapter` records entirely)
  `down` cannot resurrect them. The migration's `down` will throw
  `IrreversibleMigrationError` for any subset of operations that lost
  data, with a message explaining what was lost and pointing the dev
  at the backup directory if they need to recover.

This first migration is *also* what unblocks deleting `migrations.ts`
and the `Migrator`-typed parameters across the codebase.

## Implementation Plan

1. **Add `migration` entity type and types module.**
   - Append `"migration"` to `entityTypes` in
     `src/data/adapters/types.ts`.
   - Create `src/data/migrations/types.ts` with `Migration`,
     `MigrationDirection`, `MigrationRecordPayload`, `MigrationStatus`.

2. **Build the runner and discovery.**
   - `src/data/migrations/index.ts`: filesystem glob, dynamic import,
     id/filename validation, sorted export.
   - `src/data/migrations/runner.ts`: `status`, `up`, `down`, with
     backup helper. Internally constructs a `JsonlAdapter` with
     `skipMigrationGuard: true` for I/O.

3. **Wire the adapter guard and remove `normalizeRecords`.**
   - Add `skipMigrationGuard` option to `createJsonlAdapter`.
   - On first read, check applied migrations against the registry;
     throw `MigrationsPendingError` if anything is pending (and the
     guard isn't skipped).
   - Delete the call to `normalizeRecords` from `readRecords`.
   - Restrict `entityType: "migration"` writes to an `internal` path.

4. **Drop the per-repo `Migrator` parameter.**
   - Remove `Migrator` from `src/data/adapters/jsonl/repository.ts`.
   - Update every `createRecordRepository(...)` call site to drop the
     migrate argument. (Search `backfillWorldId`, `backfillVersionPayload`
     references.)

5. **Land the first migration.**
   - Create `src/data/migrations/<timestamp>_legacy_normalize.ts`,
     porting the body of `normalizeRecords` and helpers into `up`.
   - Implement best-effort `down`, throwing
     `IrreversibleMigrationError` where state was dropped.
   - Delete `src/data/adapters/jsonl/migrations.ts` and the now-dead
     `inferLegacyWorldId` / `backfillWorldId` exports (or move helpers
     local to the migration file).

6. **CLI script and package scripts.**
   - `scripts/migrate.ts` with `status` / `up` / `down` / `create`
     commands.
   - Add `migrate:*` scripts to `package.json`.
   - `migrate:create` writes a stub file with the correct timestamp
     prefix and a hint comment about `up` / `down`.

7. **Backups.**
   - Implement `backupStore(direction)` in `runner.ts`. Uses
     `node:fs.cpSync` (Node 18+).
   - Add `.data/backups/` to `.gitignore` if not already covered.

8. **Run the first migration locally and commit the resulting
   `.data/records.jsonl`.** (Or document that the dev must run
   `pnpm run migrate:up` once on existing data.) Decision point: this
   project's `.data/` is gitignored, so each dev runs it themselves
   the first time.

9. **Verify.**
   - `pnpm run migrate:status` shows the legacy migration as pending on
     a fresh checkout, applied after `migrate:up`.
   - Booting `next dev` against an un-migrated store throws a clear
     `MigrationsPendingError`.
   - Booting against a migrated store works as before.
   - `pnpm run migrate:down` rolls the legacy migration back; `up`
     reapplies it; the store ends up byte-identical (modulo the new
     `migration` entries, which is fine).
   - Existing test suites still pass after the per-repo `Migrator`
     argument is removed (with the assumption that test fixtures use
     up-to-date payloads; update any that don't).

## Milestones

### Milestone 1 — plumbing

`migration` entity type, `Migration` type, runner skeleton with
`status` working against a hand-edited JSONL. No CLI yet.

### Milestone 2 — CLI + backups

`scripts/migrate.ts` with `status` / `up` / `down` / `create`,
`package.json` scripts, backup directory creation, end-to-end smoke
of running an empty no-op migration.

### Milestone 3 — adapter integration

Adapter guard wired up. `Migrator` type and `normalizeRecords` deleted.
Repositories no longer pass migrate functions.

### Milestone 4 — first real migration

`<timestamp>_legacy_normalize.ts` carrying the existing normalization
logic. Manual smoke against the dev's local store. Documentation in
`AGENTS.md` (or a short `MIGRATIONS.md`) explaining the workflow.

## Success Criteria

- A new schema change is shipped by running `pnpm run migrate:create
  <slug>`, filling in `up` / `down`, and running `pnpm run migrate:up`.
- `src/data/adapters/jsonl/migrations.ts` no longer exists; no
  repository passes a `migrate` function to `createRecordRepository`.
- The app refuses to start (with a clear error) when there are pending
  migrations against the on-disk store.
- A buggy migration can be reverted in two steps: `pnpm run
  migrate:down` (best-effort logical reverse) or by restoring from the
  most recent `.data/backups/` directory.
- Running `migrate:up` then `migrate:down` then `migrate:up` against
  the same store produces equivalent record state (allowing for
  additional `migration` entity records that track the history).

## Risks / Open Questions

- **Lossy `down` for `legacy_normalize`.** `chapter` and
  `assetProjectVersion` records were intentionally dropped. The `down`
  for that first migration cannot resurrect them. Mitigation: backup
  before run; document explicitly that `down` of the legacy migration
  is for partial schema reversal only and is not a full data restore.
- **Migration files outside the Next.js bundle.** The `migrations/`
  directory is imported only by `scripts/migrate.ts` and the adapter
  guard. The guard runs at app startup but only reads the registry to
  compare ids; it does not need to import migration bodies. We can
  split the registry into two files (`ids.ts` listing applied ids, vs.
  `index.ts` doing dynamic imports) so production never bundles the
  migration code. Decision deferred until we confirm Next.js bundles
  it; if so, split.
- **Concurrent runs.** No locking. Two `migrate:up` invocations at the
  same time would race on the JSONL file. Acceptable for a single-dev
  local store; revisit if we ever multi-process this.
- **Backup pruning.** Backups accumulate forever. Acceptable for now;
  add a `migrate:prune` later if it becomes annoying.

## Notes

- Keep migrations append-only logically: `up` should be expressible as
  a transformation, never as "go read another file." That keeps them
  testable and predictable.
- Resist the urge to re-introduce read-time normalization "for
  convenience." If a payload doesn't parse, it's a missing migration,
  not a backfill opportunity.
- After this lands, the existing legacy normalization branches in
  `normalizeRecords` get one final rewrite — into the first migration —
  and then we never carry that conditional code on the read path
  again.
