import type { JsonlRecord } from "@/data/adapters/types"
import type { Migration } from "./types"

const WORLD_BEARING_TYPES = new Set([
  "book",
  "page",
  "character",
  "setting",
  "imageGeneration",
  "assetProject",
  "assetProjectVersion",
])

function inferLegacyWorldId(records: JsonlRecord[]) {
  const worldRecord = records.find((record) => record.entityType === "world")
  if (worldRecord) return worldRecord.entityId

  const worldIdFromPayload = records.find((record) => {
    if (!WORLD_BEARING_TYPES.has(record.entityType)) return false
    return typeof (record.payload as Record<string, unknown> | undefined)?.worldId === "string"
  })
  const worldPayload = worldIdFromPayload?.payload as Record<string, unknown> | undefined
  return typeof worldPayload?.worldId === "string" ? String(worldPayload.worldId) : "world-default"
}

function withWorldId(payload: unknown, worldId: string) {
  const raw = (payload ?? {}) as Record<string, unknown>
  return {
    ...raw,
    worldId: typeof raw.worldId === "string" ? raw.worldId : worldId,
  }
}

function normalizeLegacyAssetProject(record: JsonlRecord, worldId: string): JsonlRecord[] {
  const raw = (record.payload ?? {}) as Record<string, unknown>
  const kind = raw.kind === "setting" ? "setting" : "character"
  const subjectId =
    typeof raw.assetId === "string" && raw.assetId.trim() ? raw.assetId : record.entityId
  const createdAt = typeof raw.createdAt === "string" ? raw.createdAt : record.timestamp
  const latestImageGenerationId = `${record.entityType}-generation-${record.entityId}`
  const generatedOutput = (raw.generatedOutput ?? {}) as Record<string, unknown>
  const imageUrl =
    typeof generatedOutput.imageUrl === "string" ? generatedOutput.imageUrl : undefined
  const imagePath =
    typeof generatedOutput.imagePath === "string" ? generatedOutput.imagePath : undefined
  const mediaType =
    typeof generatedOutput.mediaType === "string" ? generatedOutput.mediaType : undefined
  const prompt =
    typeof generatedOutput.prompt === "string"
      ? generatedOutput.prompt
      : typeof raw.prompt === "string"
        ? raw.prompt
        : ""
  const model =
    typeof generatedOutput.model === "string" ? generatedOutput.model : "unknown-model"

  const subjectRecord =
    kind === "character"
      ? {
          entityType: "character" as const,
          entityId: subjectId,
          revision: 1,
          timestamp: record.timestamp,
          payload: {
            id: subjectId,
            worldId,
            name: typeof raw.name === "string" && raw.name.trim() ? raw.name : "Untitled Character",
            description: typeof raw.description === "string" ? raw.description : "",
            visualNotes: typeof raw.description === "string" ? raw.description : "",
            continuityNotes: typeof raw.continuityNotes === "string" ? raw.continuityNotes : "",
            styleGuide: typeof raw.styleGuide === "string" ? raw.styleGuide : undefined,
            referenceImageUrl: imageUrl,
            referenceImageGenerationId: imageUrl ? latestImageGenerationId : undefined,
            latestImageGenerationId: imageUrl ? latestImageGenerationId : undefined,
            createdAt,
            updatedAt: record.timestamp,
          },
        }
      : {
          entityType: "setting" as const,
          entityId: subjectId,
          revision: 1,
          timestamp: record.timestamp,
          payload: {
            id: subjectId,
            worldId,
            name: typeof raw.name === "string" && raw.name.trim() ? raw.name : "Untitled Setting",
            description: typeof raw.description === "string" ? raw.description : "",
            sensoryNotes: typeof raw.description === "string" ? raw.description : "",
            continuityNotes: typeof raw.continuityNotes === "string" ? raw.continuityNotes : "",
            styleGuide: typeof raw.styleGuide === "string" ? raw.styleGuide : undefined,
            referenceImageUrl: imageUrl,
            referenceImageGenerationId: imageUrl ? latestImageGenerationId : undefined,
            latestImageGenerationId: imageUrl ? latestImageGenerationId : undefined,
            createdAt,
            updatedAt: record.timestamp,
          },
        }

  const records: JsonlRecord[] = [subjectRecord]

  if (imageUrl || imagePath) {
    records.push({
      entityType: "imageGeneration",
      entityId: latestImageGenerationId,
      revision: 1,
      timestamp: record.timestamp,
      payload: {
        id: latestImageGenerationId,
        worldId,
        subjectKind: kind,
        subjectId,
        prompt,
        adjustments: typeof generatedOutput.tweaks === "string" ? generatedOutput.tweaks : undefined,
        parentGenerationId: undefined,
        imageUrl,
        imagePath,
        mediaType,
        model,
        source: "local-fallback" as const,
        createdAt,
      },
    })
  }

  return records
}

function normalizeLegacyGenerationJob(record: JsonlRecord): JsonlRecord {
  const raw = (record.payload ?? {}) as Record<string, unknown>
  const rawStep = typeof raw.step === "string" ? raw.step : ""
  return {
    ...record,
    payload: {
      id: typeof raw.id === "string" ? raw.id : record.entityId,
      bookId: typeof raw.bookId === "string" ? raw.bookId : "",
      step: rawStep === "asset-sheet" ? "illustrations" : rawStep,
      model: typeof raw.model === "string" ? raw.model : "unknown-model",
      prompt: typeof raw.prompt === "string" ? raw.prompt : "",
      parameters: raw.parameters && typeof raw.parameters === "object" ? raw.parameters : {},
      output: typeof raw.output !== "undefined" ? raw.output : {},
      status:
        raw.status === "queued" || raw.status === "running" || raw.status === "complete" || raw.status === "failed"
          ? raw.status
          : "queued",
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt : record.timestamp,
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : record.timestamp,
    },
  }
}

function bookIdFromSnapshot(book: Record<string, unknown>, raw: Record<string, unknown>) {
  if (typeof book.id === "string") return String(book.id)
  if (typeof raw.bookId === "string") return raw.bookId
  return ""
}

function normalizeVersionPayload(payload: unknown, { records, record }: { records: JsonlRecord[]; record: JsonlRecord }) {
  const worldId = inferLegacyWorldId(records)
  const raw = (payload ?? {}) as Record<string, unknown>
  const snapshot = (raw.snapshot ?? {}) as Record<string, unknown>
  const book = (snapshot.book ?? {}) as Record<string, unknown>
  const draftRaw = (snapshot.draft ?? {}) as Record<string, unknown>
  const pages = Array.isArray(snapshot.pages) ? snapshot.pages : []
  const characters = Array.isArray(snapshot.characters) ? snapshot.characters : []
  const settings = Array.isArray(snapshot.settings) ? snapshot.settings : []
  const imageGenerations = Array.isArray(snapshot.imageGenerations) ? snapshot.imageGenerations : []
  const versionWorldId =
    typeof book.worldId === "string"
      ? book.worldId
      : typeof raw.worldId === "string"
        ? raw.worldId
        : worldId

  const snapshotWorld = (typeof snapshot.world === "object" && snapshot.world
    ? (snapshot.world as Record<string, unknown>)
    : {}) as Record<string, unknown>
  const now = record.timestamp

  return {
    ...raw,
    snapshot: {
      world: {
        id: versionWorldId,
        name: typeof snapshotWorld.name === "string" ? snapshotWorld.name : "World",
        description: typeof snapshotWorld.description === "string" ? snapshotWorld.description : "",
        createdAt: typeof snapshotWorld.createdAt === "string" ? snapshotWorld.createdAt : now,
        updatedAt: typeof snapshotWorld.updatedAt === "string" ? snapshotWorld.updatedAt : now,
      },
      book: { ...book, worldId: versionWorldId },
      draft: {
        id: typeof draftRaw.id === "string" ? draftRaw.id : "draft-legacy",
        bookId: typeof draftRaw.bookId === "string" ? draftRaw.bookId : bookIdFromSnapshot(book, raw),
        outline: Array.isArray(draftRaw.outline) ? draftRaw.outline : [],
        pageOrder: Array.isArray(draftRaw.pageOrder) ? draftRaw.pageOrder : [],
        illustrationNotes: Array.isArray(draftRaw.illustrationNotes) ? draftRaw.illustrationNotes : [],
        exportFormats: Array.isArray(draftRaw.exportFormats) ? draftRaw.exportFormats : [],
        notes: typeof draftRaw.notes === "string" ? draftRaw.notes : "",
        updatedAt: typeof draftRaw.updatedAt === "string" ? draftRaw.updatedAt : now,
      },
      pages: pages.map((page) => {
        const rawPage = (page ?? {}) as Record<string, unknown>
        return {
          id: typeof rawPage.id === "string" ? rawPage.id : "",
          bookId: typeof rawPage.bookId === "string" ? rawPage.bookId : bookIdFromSnapshot(book, raw),
          worldId: typeof rawPage.worldId === "string" ? rawPage.worldId : versionWorldId,
          order: typeof rawPage.order === "number" ? rawPage.order : 0,
          title: typeof rawPage.title === "string" ? rawPage.title : "",
          text: typeof rawPage.text === "string" ? rawPage.text : "",
          phonics: Array.isArray(rawPage.phonics) ? rawPage.phonics : [],
          vocabulary: Array.isArray(rawPage.vocabulary) ? rawPage.vocabulary : [],
          illustrationPrompt: typeof rawPage.illustrationPrompt === "string" ? rawPage.illustrationPrompt : "",
          characterIds: Array.isArray(rawPage.characterIds) ? rawPage.characterIds : [],
          settingIds: Array.isArray(rawPage.settingIds) ? rawPage.settingIds : [],
          updatedAt: typeof rawPage.updatedAt === "string" ? rawPage.updatedAt : now,
        }
      }),
      characters: characters.map((character) => {
        const rawCharacter = (character ?? {}) as Record<string, unknown>
        return {
          id: typeof rawCharacter.id === "string" ? rawCharacter.id : "",
          worldId: typeof rawCharacter.worldId === "string" ? rawCharacter.worldId : versionWorldId,
          name: typeof rawCharacter.name === "string" ? rawCharacter.name : "",
          description: typeof rawCharacter.description === "string" ? rawCharacter.description : "",
          visualNotes: typeof rawCharacter.visualNotes === "string" ? rawCharacter.visualNotes : "",
          continuityNotes:
            typeof rawCharacter.continuityNotes === "string" ? rawCharacter.continuityNotes : "",
          styleGuide: typeof rawCharacter.styleGuide === "string" ? rawCharacter.styleGuide : undefined,
          referenceImageUrl:
            typeof rawCharacter.referenceImageUrl === "string"
              ? rawCharacter.referenceImageUrl
              : undefined,
          referenceImageGenerationId:
            typeof rawCharacter.referenceImageGenerationId === "string"
              ? rawCharacter.referenceImageGenerationId
              : typeof rawCharacter.latestImageGenerationId === "string"
                ? rawCharacter.latestImageGenerationId
                : undefined,
          latestImageGenerationId:
            typeof rawCharacter.latestImageGenerationId === "string"
              ? rawCharacter.latestImageGenerationId
              : undefined,
          createdAt: typeof rawCharacter.createdAt === "string" ? rawCharacter.createdAt : now,
          updatedAt: typeof rawCharacter.updatedAt === "string" ? rawCharacter.updatedAt : now,
        }
      }),
      settings: settings.map((setting) => {
        const rawSetting = (setting ?? {}) as Record<string, unknown>
        return {
          id: typeof rawSetting.id === "string" ? rawSetting.id : "",
          worldId: typeof rawSetting.worldId === "string" ? rawSetting.worldId : versionWorldId,
          name: typeof rawSetting.name === "string" ? rawSetting.name : "",
          description: typeof rawSetting.description === "string" ? rawSetting.description : "",
          sensoryNotes: typeof rawSetting.sensoryNotes === "string" ? rawSetting.sensoryNotes : "",
          continuityNotes:
            typeof rawSetting.continuityNotes === "string" ? rawSetting.continuityNotes : "",
          styleGuide: typeof rawSetting.styleGuide === "string" ? rawSetting.styleGuide : undefined,
          referenceImageUrl:
            typeof rawSetting.referenceImageUrl === "string"
              ? rawSetting.referenceImageUrl
              : undefined,
          referenceImageGenerationId:
            typeof rawSetting.referenceImageGenerationId === "string"
              ? rawSetting.referenceImageGenerationId
              : typeof rawSetting.latestImageGenerationId === "string"
                ? rawSetting.latestImageGenerationId
                : undefined,
          latestImageGenerationId:
            typeof rawSetting.latestImageGenerationId === "string"
              ? rawSetting.latestImageGenerationId
              : undefined,
          createdAt: typeof rawSetting.createdAt === "string" ? rawSetting.createdAt : now,
          updatedAt: typeof rawSetting.updatedAt === "string" ? rawSetting.updatedAt : now,
        }
      }),
      imageGenerations: imageGenerations.map((imageGeneration) => {
        const rawImageGeneration = (imageGeneration ?? {}) as Record<string, unknown>
        return {
          id: typeof rawImageGeneration.id === "string" ? rawImageGeneration.id : "",
          worldId: typeof rawImageGeneration.worldId === "string" ? rawImageGeneration.worldId : versionWorldId,
          subjectKind: rawImageGeneration.subjectKind === "setting" ? "setting" : "character",
          subjectId: typeof rawImageGeneration.subjectId === "string" ? rawImageGeneration.subjectId : "",
          prompt: typeof rawImageGeneration.prompt === "string" ? rawImageGeneration.prompt : "",
          adjustments:
            typeof rawImageGeneration.adjustments === "string"
              ? rawImageGeneration.adjustments
              : undefined,
          parentGenerationId:
            typeof rawImageGeneration.parentGenerationId === "string"
              ? rawImageGeneration.parentGenerationId
              : undefined,
          imageUrl:
            typeof rawImageGeneration.imageUrl === "string"
              ? rawImageGeneration.imageUrl
              : undefined,
          imagePath:
            typeof rawImageGeneration.imagePath === "string"
              ? rawImageGeneration.imagePath
              : undefined,
          mediaType:
            typeof rawImageGeneration.mediaType === "string"
              ? rawImageGeneration.mediaType
              : undefined,
          model: typeof rawImageGeneration.model === "string" ? rawImageGeneration.model : "unknown-model",
          source:
            rawImageGeneration.source === "ai-gateway" ? "ai-gateway" : "local-fallback",
          createdAt:
            typeof rawImageGeneration.createdAt === "string" ? rawImageGeneration.createdAt : now,
        }
      }),
    },
  }
}

export const migration: Migration = {
  id: "20260508120000_legacy_normalize",
  description: "Fold legacy on-read normalization into a real migration.",
  up(records) {
    const worldId = inferLegacyWorldId(records)
    const output: JsonlRecord[] = []

    for (const record of records) {
      const entityType = record.entityType as string

      if (entityType === "chapter" || entityType === "assetProjectVersion") {
        continue
      }
      if (entityType === "assetProject") {
        output.push(...normalizeLegacyAssetProject(record, worldId))
        continue
      }
      if (entityType === "character" || entityType === "setting") {
        const raw = (record.payload ?? {}) as Record<string, unknown>
        const base = {
          id: typeof raw.id === "string" ? raw.id : record.entityId,
          worldId: typeof raw.worldId === "string" ? raw.worldId : worldId,
          name: typeof raw.name === "string" ? raw.name : "",
          description: typeof raw.description === "string" ? raw.description : "",
          createdAt: typeof raw.createdAt === "string" ? raw.createdAt : record.timestamp,
          updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : record.timestamp,
        }
        output.push({
          ...record,
          payload:
            record.entityType === "character"
              ? {
                  ...base,
                  visualNotes: typeof raw.visualNotes === "string" ? raw.visualNotes : "",
                  continuityNotes: typeof raw.continuityNotes === "string" ? raw.continuityNotes : "",
                  styleGuide: typeof raw.styleGuide === "string" ? raw.styleGuide : undefined,
                  referenceImageUrl:
                    typeof raw.referenceImageUrl === "string" ? raw.referenceImageUrl : undefined,
                  latestImageGenerationId:
                    typeof raw.latestImageGenerationId === "string"
                      ? raw.latestImageGenerationId
                      : undefined,
                }
              : {
                  ...base,
                  sensoryNotes: typeof raw.sensoryNotes === "string" ? raw.sensoryNotes : "",
                  continuityNotes: typeof raw.continuityNotes === "string" ? raw.continuityNotes : "",
                  styleGuide: typeof raw.styleGuide === "string" ? raw.styleGuide : undefined,
                  referenceImageUrl:
                    typeof raw.referenceImageUrl === "string" ? raw.referenceImageUrl : undefined,
                  latestImageGenerationId:
                    typeof raw.latestImageGenerationId === "string"
                      ? raw.latestImageGenerationId
                      : undefined,
                },
        })
        continue
      }
      if (entityType === "imageGeneration") {
        const raw = (record.payload ?? {}) as Record<string, unknown>
        output.push({
          ...record,
          payload: {
            id: typeof raw.id === "string" ? raw.id : record.entityId,
            worldId: typeof raw.worldId === "string" ? raw.worldId : worldId,
            subjectKind: raw.subjectKind === "setting" ? "setting" : "character",
            subjectId: typeof raw.subjectId === "string" ? raw.subjectId : "",
            prompt: typeof raw.prompt === "string" ? raw.prompt : "",
            adjustments: typeof raw.adjustments === "string" ? raw.adjustments : undefined,
            parentGenerationId:
              typeof raw.parentGenerationId === "string" ? raw.parentGenerationId : undefined,
            imageUrl: typeof raw.imageUrl === "string" ? raw.imageUrl : undefined,
            imagePath: typeof raw.imagePath === "string" ? raw.imagePath : undefined,
            mediaType: typeof raw.mediaType === "string" ? raw.mediaType : undefined,
            model: typeof raw.model === "string" ? raw.model : "unknown-model",
            source: raw.source === "ai-gateway" ? "ai-gateway" : "local-fallback",
            createdAt: typeof raw.createdAt === "string" ? raw.createdAt : record.timestamp,
          },
        })
        continue
      }
      if (entityType === "generationJob") {
        output.push(normalizeLegacyGenerationJob(record))
        continue
      }
      if (entityType === "page") {
        const raw = (record.payload ?? {}) as Record<string, unknown>
        output.push({
          ...record,
          payload: {
            id: typeof raw.id === "string" ? raw.id : record.entityId,
            bookId: typeof raw.bookId === "string" ? raw.bookId : "",
            worldId: typeof raw.worldId === "string" ? raw.worldId : worldId,
            order: typeof raw.order === "number" ? raw.order : 0,
            title: typeof raw.title === "string" ? raw.title : "",
            text: typeof raw.text === "string" ? raw.text : "",
            phonics: Array.isArray(raw.phonics) ? raw.phonics : [],
            vocabulary: Array.isArray(raw.vocabulary) ? raw.vocabulary : [],
            illustrationPrompt: typeof raw.illustrationPrompt === "string" ? raw.illustrationPrompt : "",
            characterIds: Array.isArray(raw.characterIds) ? raw.characterIds : [],
            settingIds: Array.isArray(raw.settingIds) ? raw.settingIds : [],
            updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : record.timestamp,
          },
        })
        continue
      }
      if (entityType === "book") {
        output.push({
          ...record,
          payload: withWorldId(record.payload, worldId),
        })
        continue
      }
      if (entityType === "draft") {
        const raw = (record.payload ?? {}) as Record<string, unknown>
        output.push({
          ...record,
          payload: {
            id: typeof raw.id === "string" ? raw.id : record.entityId,
            bookId: typeof raw.bookId === "string" ? raw.bookId : "",
            outline: Array.isArray(raw.outline) ? raw.outline : [],
            pageOrder: Array.isArray(raw.pageOrder) ? raw.pageOrder : [],
            illustrationNotes: Array.isArray(raw.illustrationNotes) ? raw.illustrationNotes : [],
            exportFormats: Array.isArray(raw.exportFormats) ? raw.exportFormats : [],
            notes: typeof raw.notes === "string" ? raw.notes : "",
            updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : record.timestamp,
          },
        })
        continue
      }
      if (entityType === "version") {
        output.push({
          ...record,
          payload: normalizeVersionPayload(record.payload, { records, record }),
        })
        continue
      }
      output.push(record)
    }

    return output
  },
  down() {
    throw new Error("Down migration for legacy_normalize is not possible (lossy transformations occurred).")
  },
}
