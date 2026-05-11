import type { JsonlRecord } from "@/data/adapters/types"
import type { Migration } from "./types"

function getPayload(record: JsonlRecord) {
  return (record.payload ?? {}) as Record<string, unknown>
}

function promoteReferencePointer(payload: Record<string, unknown>) {
  const referenceImageGenerationId =
    typeof payload.referenceImageGenerationId === "string"
      ? payload.referenceImageGenerationId
      : typeof payload.latestImageGenerationId === "string"
        ? payload.latestImageGenerationId
        : undefined

  const nextPayload: Record<string, unknown> = { ...payload }
  if (referenceImageGenerationId) {
    nextPayload.referenceImageGenerationId = referenceImageGenerationId
  }

  delete nextPayload.latestImageGenerationId
  return nextPayload
}

function restoreLegacyPointer(payload: Record<string, unknown>) {
  const latestImageGenerationId =
    typeof payload.latestImageGenerationId === "string"
      ? payload.latestImageGenerationId
      : typeof payload.referenceImageGenerationId === "string"
        ? payload.referenceImageGenerationId
        : undefined

  const nextPayload: Record<string, unknown> = { ...payload }
  if (latestImageGenerationId) {
    nextPayload.latestImageGenerationId = latestImageGenerationId
  }

  delete nextPayload.referenceImageGenerationId
  return nextPayload
}

function migrateVersionPayload(
  record: JsonlRecord,
  transform: (payload: Record<string, unknown>) => Record<string, unknown>,
) {
  const payload = getPayload(record)
  const snapshot = (payload.snapshot ?? {}) as Record<string, unknown>
  const nextSnapshot = { ...snapshot }

  const transformEntries = (entries: unknown) =>
    Array.isArray(entries)
      ? entries.map((entry) =>
          entry && typeof entry === "object" ? transform(entry as Record<string, unknown>) : entry,
        )
      : entries

  nextSnapshot.characters = transformEntries(snapshot.characters)
  nextSnapshot.settings = transformEntries(snapshot.settings)

  return {
    ...record,
    payload: {
      ...payload,
      snapshot: nextSnapshot,
    },
  }
}

export const migration: Migration = {
  id: "20260511123000_reference_image_generation_id",
  description: "Backfill canonical reference image generation ids and drop the legacy alias.",
  up(records: JsonlRecord[]): JsonlRecord[] {
    return records.map((record) => {
      if (record.entityType === "character" || record.entityType === "setting") {
        return {
          ...record,
          payload: promoteReferencePointer(getPayload(record)),
        }
      }

      if (record.entityType === "version") {
        return migrateVersionPayload(record, promoteReferencePointer)
      }

      return record
    })
  },
  down(records: JsonlRecord[]): JsonlRecord[] {
    return records.map((record) => {
      if (record.entityType === "character" || record.entityType === "setting") {
        return {
          ...record,
          payload: restoreLegacyPointer(getPayload(record)),
        }
      }

      if (record.entityType === "version") {
        return migrateVersionPayload(record, restoreLegacyPointer)
      }

      return record
    })
  },
}
