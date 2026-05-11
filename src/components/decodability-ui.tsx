"use client"

import { Badge } from "@/components/ui/badge"
import type {
  DecodabilityFinding,
  DecodabilityPageReport,
  DecodabilityReport,
  DecodabilitySummary,
} from "@/modules/decodability/types"

type DecodabilitySummaryBadgeProps = {
  summary: DecodabilitySummary
}

function severityVariant(severity: DecodabilityFinding["severity"]) {
  return severity === "info" ? "outline" : "destructive"
}

function formatReason(reason: DecodabilityFinding["reason"]) {
  return reason
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

export function DecodabilitySummaryBadge({ summary }: DecodabilitySummaryBadgeProps) {
  return (
    <Badge variant={summary.status === "pass" ? "secondary" : "destructive"} className="rounded-md">
      {summary.label}
    </Badge>
  )
}

export function DecodabilitySummaryPanel({ report }: { report: DecodabilityReport }) {
  return (
    <section className="rounded-3xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <DecodabilitySummaryBadge summary={report.summary} />
            <h3 className="font-semibold">Decodability Review</h3>
          </div>
          <p className="text-sm text-muted-foreground">{report.summary.details}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="rounded-md">
            {report.summary.flaggedPages} flagged pages
          </Badge>
          <Badge variant="outline" className="rounded-md">
            {report.summary.flaggedFindings} findings
          </Badge>
        </div>
      </div>
      {report.findings.length > 0 ? (
        <div className="mt-4 overflow-hidden rounded-2xl border">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b bg-muted/40 px-3 py-2 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            <span>Finding</span>
            <span>Page</span>
          </div>
          <div className="divide-y">
            {report.findings.slice(0, 6).map((finding) => (
              <div key={`${finding.pageId}:${finding.normalizedWord}:${finding.occurrence}`} className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words font-medium">{finding.word}</span>
                    <Badge variant={severityVariant(finding.severity)} className="rounded-md">
                      {formatReason(finding.reason)}
                    </Badge>
                  </div>
                  <p className="break-words text-sm text-muted-foreground">{finding.suggestedAction}</p>
                </div>
                <span className="text-sm text-muted-foreground">{finding.pageTitle}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border bg-muted/30 p-3 text-sm text-muted-foreground">
          No flagged words in the current draft.
        </p>
      )}
    </section>
  )
}

export function DecodabilityPageFindings({ report }: { report?: DecodabilityPageReport }) {
  if (!report) return null

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <DecodabilitySummaryBadge summary={report.summary} />
            <h2 className="font-semibold">Decodability Review</h2>
          </div>
          <p className="text-sm text-muted-foreground">{report.summary.details}</p>
        </div>
        <Badge variant="outline" className="rounded-md">
          {report.findings.length} findings
        </Badge>
      </div>
      {report.findings.length > 0 ? (
        <div className="mt-4 space-y-2">
          {report.findings.map((finding) => (
            <div key={`${finding.normalizedWord}:${finding.occurrence}`} className="rounded-2xl border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="break-words font-medium">{finding.word}</span>
                <Badge variant={severityVariant(finding.severity)} className="rounded-md">
                  {finding.severity}
                </Badge>
                <Badge variant="outline" className="rounded-md">
                  {formatReason(finding.reason)}
                </Badge>
              </div>
              <p className="mt-2 break-words text-sm text-muted-foreground">{finding.suggestedAction}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border bg-muted/30 p-3 text-sm text-muted-foreground">
          This page has no flagged words.
        </p>
      )}
    </section>
  )
}
