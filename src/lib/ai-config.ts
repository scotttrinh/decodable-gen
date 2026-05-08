import { createGateway, gateway, type ImageModel } from "ai"

import type { GenerationStep } from "@/modules/generation/types"

export type GenerationModelTarget = GenerationStep | "exportSummary"
export type AssetImageModelTarget = "asset-character" | "asset-setting"

const DEFAULT_MODEL = "openai/gpt-5.4-mini"
const DEFAULT_IMAGE_MODEL = "openai/gpt-image-1"

const STEP_MODEL_ENV_KEYS: Record<GenerationModelTarget, string> = {
  spec: "AI_MODEL_SPEC",
  outline: "AI_MODEL_OUTLINE",
  characters: "AI_MODEL_CHARACTERS",
  settings: "AI_MODEL_SETTINGS",
  pages: "AI_MODEL_PAGES",
  illustrations: "AI_MODEL_ILLUSTRATIONS",
  finalize: "AI_MODEL_FINALIZE",
  "asset-sheet": "AI_MODEL_ASSET_SHEET",
  exportSummary: "AI_MODEL_EXPORT_SUMMARY",
}

const ASSET_IMAGE_MODEL_ENV_KEYS: Record<AssetImageModelTarget, string> = {
  "asset-character": "AI_MODEL_ASSET_CHARACTER",
  "asset-setting": "AI_MODEL_ASSET_SETTING",
}

function readGatewayApiKey(env: Record<string, string | undefined> = process.env) {
  return env.AI_GATEWAY_API_KEY ?? env.VERCEL_AI_GATEWAY_API_KEY
}

function readModelId(target: GenerationModelTarget, env: Record<string, string | undefined> = process.env) {
  const stepSpecificModel = env[STEP_MODEL_ENV_KEYS[target]]
  return stepSpecificModel ?? env.AI_MODEL ?? DEFAULT_MODEL
}

function readAssetImageModelId(
  target: AssetImageModelTarget,
  env: Record<string, string | undefined> = process.env,
) {
  const stepSpecificModel = env[ASSET_IMAGE_MODEL_ENV_KEYS[target]]
  return stepSpecificModel ?? env.AI_IMAGE_MODEL ?? env.AI_MODEL_ASSET_IMAGE ?? env.AI_MODEL ?? DEFAULT_IMAGE_MODEL
}

function buildGateway(env: Record<string, string | undefined> = process.env) {
  const apiKey = readGatewayApiKey(env)
  return apiKey ? createGateway({ apiKey }) : gateway
}

export function getGenerationModel(target: GenerationModelTarget, env: Record<string, string | undefined> = process.env) {
  return buildGateway(env).languageModel(readModelId(target, env))
}

export function getGenerationModelId(target: GenerationModelTarget, env: Record<string, string | undefined> = process.env) {
  return readModelId(target, env)
}

export function getAssetImageModel(target: AssetImageModelTarget, env: Record<string, string | undefined> = process.env): ImageModel {
  return buildGateway(env).imageModel(readAssetImageModelId(target, env)) as unknown as ImageModel
}

export function getAssetImageModelId(target: AssetImageModelTarget, env: Record<string, string | undefined> = process.env) {
  return readAssetImageModelId(target, env)
}

export function getGatewayApiKey(env: Record<string, string | undefined> = process.env) {
  return readGatewayApiKey(env)
}
