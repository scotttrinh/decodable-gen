import type { JsonlRecord } from "@/data/adapters/types"
import type { Migration } from "./types"

export const migration: Migration = {
  id: "20260508130000_world_style_guide",
  description: "Move styleGuide from characters and settings to their respective worlds.",
  up(records: JsonlRecord[]): JsonlRecord[] {
    const assetStyleGuides = new Map<string, string>()

    // Identify asset styles to promote to worlds that don't have one
    for (const record of records) {
      if (record.entityType === "character" || record.entityType === "setting") {
        const payload = record.payload as any
        if (payload.styleGuide && payload.worldId) {
          if (!assetStyleGuides.has(payload.worldId)) {
            assetStyleGuides.set(payload.worldId, payload.styleGuide)
          }
        }
      }
    }

    return records.map((record) => {
      if (record.entityType === "world") {
        const payload = { ...(record.payload as any) }
        // If the world doesn't have a style guide, take it from one of its assets
        if (!payload.styleGuide && assetStyleGuides.has(record.entityId)) {
          payload.styleGuide = assetStyleGuides.get(record.entityId)
          return { ...record, payload }
        }
      }
      if (record.entityType === "character" || record.entityType === "setting") {
        const payload = { ...(record.payload as any) }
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
        const payload = record.payload as any
        if (payload.styleGuide) {
          worldStyles.set(record.entityId, payload.styleGuide)
        }
      }
    }

    return records.map((record) => {
      if (record.entityType === "character" || record.entityType === "setting") {
        const payload = { ...(record.payload as any) }
        if (worldStyles.has(payload.worldId)) {
          payload.styleGuide = worldStyles.get(payload.worldId)
          return { ...record, payload }
        }
      }
      return record
    })
  },
}
