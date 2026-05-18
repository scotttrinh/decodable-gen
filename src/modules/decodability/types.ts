import type { BookSnapshot } from "@/modules/book/types"

export const decodabilitySeverityValues = ["info", "warning", "error"] as const
export const decodabilityReasonValues = [
  "punctuation-only",
  "unknown-word",
  "unfocused-pattern",
  "repeated-questionable-form",
  "proper-noun",
] as const

export type DecodabilitySeverity = (typeof decodabilitySeverityValues)[number]
export type DecodabilityReason = (typeof decodabilityReasonValues)[number]

export type DecodabilityFinding = {
  pageId: string
  pageTitle: string
  word: string
  normalizedWord: string
  reason: DecodabilityReason
  severity: DecodabilitySeverity
  suggestedAction: string
  occurrence: number
  matchedPattern?: string
}

export type DecodabilitySummary = {
  status: "pass" | "needs-review"
  label: string
  details: string
  counts: {
    info: number
    warning: number
    error: number
  }
  flaggedPages: number
  flaggedFindings: number
}

export type DecodabilityPageReport = {
  pageId: string
  pageTitle: string
  findings: DecodabilityFinding[]
  summary: DecodabilitySummary
}

export type DecodabilityReport = {
  pages: DecodabilityPageReport[]
  findings: DecodabilityFinding[]
  summary: DecodabilitySummary
}

export type ValidatedBookSnapshot = BookSnapshot & {
  decodability: DecodabilityReport
}
