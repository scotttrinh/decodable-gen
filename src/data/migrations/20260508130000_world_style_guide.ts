import type { JsonlRecord } from "@/data/adapters/types"
import type { Migration } from "./types"

function getPayload(record: JsonlRecord) {
  return (record.payload ?? {}) as Record<string, unknown>
}

export const migration: Migration = {
  id: "20260508130000_world_style_guide",
  description: "Move styleGuide from characters and settings to their respective worlds.",
  up(records: JsonlRecord[]): JsonlRecord[] {
    const assetStyleGuides = new Map<string, string>()

    // Identify asset styles to promote to worlds that don't have one
    for (const record of records) {
      if (record.entityType === "character" || record.entityType === "setting") {
        const payload = getPayload(record)
        const styleGuide = typeof payload.styleGuide === "string" ? payload.styleGuide : undefined
        const worldId = typeof payload.worldId === "string" ? payload.worldId : undefined
        if (styleGuide && worldId) {
          if (!assetStyleGuides.has(worldId)) {
            assetStyleGuides.set(worldId, styleGuide)
          }
        }
      }
    }

    return records.map((record) => {
      if (record.entityType === "world") {
        const payload = { ...getPayload(record) }
        // If the world doesn't have a style guide, take it from one of its assets
        if (!payload.styleGuide && assetStyleGuides.has(record.entityId)) {
          payload.styleGuide = assetStyleGuides.get(record.entityId)
          return { ...record, payload }
        }
      }
      if (record.entityType === "character" || record.entityType === "setting") {
        const payload = { ...getPayload(record) }
        if (payload.styleGuide !== undefined) {
          delete payload.styleGuide
          return { ...record, payload }
        }
      }
      return record
    })
  },
  down(records: JsonlRecord[]): JsonlRecord[] {
    // Reversing this perfectly is hard because we don't know which asset had which style.
    // We'll just put the world style back on every asset.
    const worldStyles = new Map<string, string>()
    for (const record of records) {
      if (record.entityType === "world") {
        const payload = getPayload(record)
        if (typeof payload.styleGuide === "string") {
          worldStyles.set(record.entityId, payload.styleGuide)
        }
      }
    }

    return records.map((record) => {
      if (record.entityType === "character" || record.entityType === "setting") {
        const payload = { ...getPayload(record) }
        if (typeof payload.worldId === "string" && worldStyles.has(payload.worldId)) {
          payload.styleGuide = worldStyles.get(payload.worldId)
          return { ...record, payload }
        }
      }
      return record
    })
  },
}
