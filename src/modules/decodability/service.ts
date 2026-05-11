import type { Book, BookSnapshot, Page } from "@/modules/book/types"
import { ortonGillinghamFocuses } from "@/modules/book/og-focuses"
import type { Character, Setting } from "@/modules/canon/types"

import type {
  DecodabilityFinding,
  DecodabilityPageReport,
  DecodabilityReason,
  DecodabilityReport,
  DecodabilitySeverity,
  DecodabilitySummary,
} from "@/modules/decodability/types"

const baselineWords = new Set([
  "a",
  "an",
  "and",
  "are",
  "be",
  "but",
  "can",
  "for",
  "from",
  "go",
  "he",
  "her",
  "here",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "no",
  "not",
  "of",
  "on",
  "our",
  "out",
  "said",
  "she",
  "so",
  "the",
  "they",
  "this",
  "to",
  "we",
  "were",
  "what",
  "when",
  "where",
  "who",
  "will",
  "with",
  "you",
])

const baselineContractions = new Set([
  "can't",
  "don't",
  "i'm",
  "i've",
  "it's",
  "let's",
  "she's",
  "they're",
  "we're",
  "you're",
  "won't",
  "wouldn't",
  "couldn't",
  "shouldn't",
  "n't",
  "'re",
  "'s",
  "'ve",
  "'m",
  "'ll",
  "'d",
])

const vowelLetters = new Set(["a", "e", "i", "o", "u"])

const patternCatalog = Array.from(
  new Set(
    ortonGillinghamFocuses
      .flatMap((focus) => focus.phonics)
      .map((pattern) => pattern.trim().toLowerCase())
      .filter((pattern) => pattern.length > 1 && !pattern.includes(" "))
      .sort((left, right) => {
        const leftHasVowel = /[aeiou]/.test(left)
        const rightHasVowel = /[aeiou]/.test(right)
        if (leftHasVowel !== rightHasVowel) return leftHasVowel ? -1 : 1
        if (left.length !== right.length) return right.length - left.length
        return left.localeCompare(right)
      }),
  ),
)

type ValidationContext = {
  characters?: Character[]
  settings?: Setting[]
}

type EntityWordSets = {
  selected: Set<string>
  unselected: Set<string>
}

function tokenize(text: string) {
  return text.match(/[A-Za-z]+(?:'[A-Za-z]+)*|[0-9]+|[^\sA-Za-z0-9]+/g) ?? []
}

function stripEdgePunctuation(value: string) {
  return value.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "")
}

function normalizeWord(value: string) {
  return stripEdgePunctuation(value).toLowerCase()
}

function normalizeFocusToken(value: string) {
  return value.trim().toLowerCase()
}

function extractAllowedVowels(focusTokens: string[]) {
  const allowed = new Set<string>()
  for (const token of focusTokens) {
    const shortMatch = token.match(/^short\s+([aeiou])$/)
    if (shortMatch) {
      allowed.add(shortMatch[1])
      continue
    }
    if (token === "closed syllables") {
      for (const letter of vowelLetters) allowed.add(letter)
    }
  }
  return allowed
}

function extractAllowedPatterns(focusTokens: string[]) {
  return new Set(focusTokens.filter((token) => token.length > 1 && !token.startsWith("short ")))
}

function addEntityNameWords(words: Set<string>, name: string) {
  for (const token of name.split(/[\s-]+/)) {
    const normalized = normalizeWord(token)
    if (normalized) words.add(normalized)
  }
}

function buildEntityWordSets(page: Page, context?: ValidationContext): EntityWordSets {
  const selected = new Set<string>()
  const unselected = new Set<string>()

  for (const entity of context?.characters ?? []) {
    addEntityNameWords(page.characterIds.includes(entity.id) ? selected : unselected, entity.name)
  }
  for (const entity of context?.settings ?? []) {
    addEntityNameWords(page.settingIds.includes(entity.id) ? selected : unselected, entity.name)
  }

  return { selected, unselected }
}

function buildAllowedWords(book: Book, page: Page, entityWords: EntityWordSets) {
  const allowedWords = new Set<string>()
  for (const word of [...book.vocabularyFocus, ...page.vocabulary]) {
    allowedWords.add(word.trim().toLowerCase())
  }
  for (const word of baselineWords) allowedWords.add(word)
  for (const contraction of baselineContractions) allowedWords.add(contraction)
  for (const word of entityWords.selected) allowedWords.add(word)

  return allowedWords
}

function getSentenceBoundaries(token: string) {
  return /[.!?]+$/.test(token)
}

function summarizeFindings(findings: DecodabilityFinding[]): DecodabilitySummary {
  const counts = {
    info: findings.filter((finding) => finding.severity === "info").length,
    warning: findings.filter((finding) => finding.severity === "warning").length,
    error: findings.filter((finding) => finding.severity === "error").length,
  }
  const flaggedPages = new Set(findings.map((finding) => finding.pageId)).size

  if (findings.length === 0) {
    return {
      status: "pass",
      label: "Pass",
      details: "No decodability issues found.",
      counts,
      flaggedPages,
      flaggedFindings: findings.length,
    }
  }

  const wordLabel = findings.length === 1 ? "flagged word" : "flagged words"
  const pageLabel = flaggedPages === 1 ? "page" : "pages"
  return {
    status: "needs-review",
    label: "Needs review",
    details: `${findings.length} ${wordLabel} across ${flaggedPages} ${pageLabel}.`,
    counts,
    flaggedPages,
    flaggedFindings: findings.length,
  }
}

function makeFinding(
  pageId: string,
  pageTitle: string,
  word: string,
  normalizedWord: string,
  reason: DecodabilityReason,
  suggestedAction: string,
  occurrence: number,
  severity: DecodabilitySeverity = "warning",
  matchedPattern?: string,
): DecodabilityFinding {
  return {
    pageId,
    pageTitle,
    word,
    normalizedWord,
    reason,
    severity,
    suggestedAction,
    occurrence,
    matchedPattern,
  }
}

export function validatePageDecodability(
  page: Page,
  book: Book,
  context?: ValidationContext,
): DecodabilityPageReport {
  const entityWords = buildEntityWordSets(page, context)
  const allowedWords = buildAllowedWords(book, page, entityWords)
  const focusTokens = Array.from(
    new Set(
      [...book.phonicsFocus, ...page.phonics].map((token) => normalizeFocusToken(token)).filter(Boolean),
    ),
  )
  const allowedVowels = extractAllowedVowels(focusTokens)
  const allowedPatterns = extractAllowedPatterns(focusTokens)
  const blockedPatterns = patternCatalog.filter(
    (pattern) => !allowedPatterns.has(pattern) && !/^short\s+[aeiou]$/.test(pattern),
  )
  const findings: DecodabilityFinding[] = []
  const seenQuestionableWords = new Set<string>()

  let sentenceStart = true
  for (const token of tokenize(page.text)) {
    if (/^[0-9]+$/.test(token)) {
      sentenceStart = false
      continue
    }

    if (/^[^\w\s]+$/.test(token)) {
      if (token.length > 1 && token !== "'" && token !== "’") {
        findings.push(
          makeFinding(
            page.id,
            page.title,
            token,
            token,
            "punctuation-only",
            "Replace unusual punctuation with a simple word or sentence break.",
            findings.length + 1,
            "info",
          ),
        )
      }
      if (getSentenceBoundaries(token)) sentenceStart = true
      continue
    }

    const normalized = normalizeWord(token)
    if (!normalized) continue

    const rawLower = stripEdgePunctuation(token).toLowerCase()
    if (allowedWords.has(normalized) || allowedWords.has(rawLower) || baselineContractions.has(rawLower)) {
      sentenceStart = getSentenceBoundaries(token)
      continue
    }

    const matchedPattern = blockedPatterns.find((pattern) => normalized.includes(pattern))
    if (matchedPattern) {
      const repeated = seenQuestionableWords.has(normalized)
      findings.push(
        makeFinding(
          page.id,
          page.title,
          token,
          normalized,
          repeated ? "repeated-questionable-form" : "unfocused-pattern",
          `Rewrite the word so it uses the selected focus instead of "${matchedPattern}".`,
          findings.length + 1,
          "warning",
          matchedPattern,
        ),
      )
      seenQuestionableWords.add(normalized)
      sentenceStart = false
      continue
    }

    if (entityWords.unselected.has(normalized)) {
      const repeated = seenQuestionableWords.has(normalized)
      findings.push(
        makeFinding(
          page.id,
          page.title,
          token,
          normalized,
          repeated ? "repeated-questionable-form" : "proper-noun",
          "Select this character or setting for the page, replace the name, or add it to supported vocabulary.",
          findings.length + 1,
          "warning",
        ),
      )
      seenQuestionableWords.add(normalized)
      sentenceStart = false
      continue
    }

    const vowelsInWord = normalized.match(/[aeiou]/g) ?? []
    const onlyAllowedVowels =
      vowelsInWord.length > 0 && vowelsInWord.every((letter) => allowedVowels.has(letter))
    if (onlyAllowedVowels) {
      sentenceStart = false
      continue
    }

    if (!sentenceStart && /^[A-Z]/.test(token)) {
      const repeated = seenQuestionableWords.has(normalized)
      findings.push(
        makeFinding(
          page.id,
          page.title,
          token,
          normalized,
          repeated ? "repeated-questionable-form" : "proper-noun",
          "Replace the name with a selected character or setting name, or add it to the supported vocabulary.",
          findings.length + 1,
          "warning",
        ),
      )
      seenQuestionableWords.add(normalized)
      sentenceStart = false
      continue
    }

    const repeated = seenQuestionableWords.has(normalized)
    findings.push(
      makeFinding(
        page.id,
        page.title,
        token,
        normalized,
        repeated ? "repeated-questionable-form" : "unknown-word",
        "Replace the word with a supported vocabulary item or revise it to match the selected phonics.",
        findings.length + 1,
        "warning",
      ),
    )
    seenQuestionableWords.add(normalized)
    sentenceStart = false
  }

  return {
    pageId: page.id,
    pageTitle: page.title,
    findings,
    summary: summarizeFindings(findings),
  }
}

export function validateBookDecodability(snapshot: BookSnapshot): DecodabilityReport {
  const pages = snapshot.pages.map((page) =>
    validatePageDecodability(page, snapshot.book, {
      characters: snapshot.characters,
      settings: snapshot.settings,
    }),
  )
  const findings = pages.flatMap((page) => page.findings)
  return {
    pages,
    findings,
    summary: summarizeFindings(findings),
  }
}

export function summarizeDecodability(report: DecodabilityReport | DecodabilityPageReport) {
  return report.summary
}
