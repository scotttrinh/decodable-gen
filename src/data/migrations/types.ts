import type { JsonlRecord } from "@/data/adapters/types"

export type MigrationDirection = "up" | "down"

export type MigrationRecordPayload = {
  direction: MigrationDirection
}

export interface Migration {
  id: string
  description: string
  up(records: JsonlRecord[]): JsonlRecord[]
  down(records: JsonlRecord[]): JsonlRecord[]
}

export type MigrationStatus = {
  id: string
  applied: boolean
  appliedAt: string | null
}
