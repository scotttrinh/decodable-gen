"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { generationStepSchema, readingLevelSchema } from "@/lib/book-types"
import {
  createVersionFromDraft,
  getBookSnapshot,
  lockVersion,
  restoreVersion,
  updateBookTitle,
  updateDraftNotes,
  updatePageRecord,
  updateReadingMetadata,
} from "@/lib/store"
import { runGenerationStep } from "@/lib/generation"

const bookFormSchema = z.object({
  bookId: z.string(),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  summary: z.string().min(1),
  readingLevel: readingLevelSchema,
  phonicsFocus: z.string(),
  vocabularyFocus: z.string(),
  targetPageCount: z.coerce.number().int().min(4),
  notes: z.string(),
  outline: z.string(),
  illustrationNotes: z.string(),
})

const pageFormSchema = z.object({
  bookId: z.string(),
  pageId: z.string(),
  title: z.string().min(1),
  text: z.string().min(1),
  illustrationPrompt: z.string().min(1),
  phonics: z.string(),
  vocabulary: z.string(),
})

function splitList(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export async function saveBookDraftAction(formData: unknown) {
  const parsed = bookFormSchema.parse(formData)
  updateBookTitle(parsed.bookId, parsed.title, parsed.subtitle, parsed.summary)
  updateReadingMetadata(
    parsed.bookId,
    parsed.readingLevel,
    splitList(parsed.phonicsFocus),
    splitList(parsed.vocabularyFocus),
    parsed.targetPageCount,
  )
  updateDraftNotes(
    parsed.bookId,
    parsed.notes,
    splitList(parsed.outline),
    splitList(parsed.illustrationNotes),
    ["web", "pdf"],
  )
  revalidatePath("/")
  revalidatePath(`/books/${parsed.bookId}`)
  return { ok: true }
}

export async function savePageAction(formData: unknown) {
  const parsed = pageFormSchema.parse(formData)
  updatePageRecord(parsed.bookId, parsed.pageId, {
    title: parsed.title,
    text: parsed.text,
    illustrationPrompt: parsed.illustrationPrompt,
    phonics: splitList(parsed.phonics),
    vocabulary: splitList(parsed.vocabulary),
  })
  revalidatePath("/")
  revalidatePath(`/books/${parsed.bookId}`)
  return { ok: true }
}

export async function createVersionAction(input: { bookId: string; label: string }) {
  const version = createVersionFromDraft(input.bookId, input.label)
  revalidatePath("/")
  revalidatePath(`/books/${input.bookId}`)
  return version
}

export async function restoreVersionAction(input: { versionId: string }) {
  const restored = restoreVersion(input.versionId)
  revalidatePath("/")
  revalidatePath(`/books/${restored.bookId}`)
  return restored
}

export async function lockVersionAction(input: { versionId: string; locked: boolean }) {
  const version = lockVersion(input.versionId, input.locked)
  revalidatePath("/")
  revalidatePath(`/books/${version.bookId}`)
  return version
}

export async function generateStepAction(input: { bookId: string; step: z.infer<typeof generationStepSchema> }) {
  const snapshot = getBookSnapshot(input.bookId)
  if (!snapshot) throw new Error("Book not found")
  const result = await runGenerationStep(snapshot, input.step)
  revalidatePath("/")
  revalidatePath(`/books/${input.bookId}`)
  return result
}

