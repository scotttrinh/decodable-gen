import { createGateway, gateway } from "ai"

import type { GenerationStep } from "@/lib/book-types"

export type GenerationModelTarget = GenerationStep | "exportSummary"

const DEFAULT_MODEL = "openai/gpt-5.4-mini"

const STEP_MODEL_ENV_KEYS: Record<GenerationModelTarget, string> = {
  spec: "AI_MODEL_SPEC",
  outline: "AI_MODEL_OUTLINE",
  characters: "AI_MODEL_CHARACTERS",
  settings: "AI_MODEL_SETTINGS",
  pages: "AI_MODEL_PAGES",
  illustrations: "AI_MODEL_ILLUSTRATIONS",
  finalize: "AI_MODEL_FINALIZE",
  exportSummary: "AI_MODEL_EXPORT_SUMMARY",
}

function readGatewayApiKey(env: Record<string, string | undefined> = process.env) {
  return env.AI_GATEWAY_API_KEY ?? env.VERCEL_AI_GATEWAY_API_KEY
}

function readModelId(target: GenerationModelTarget, env: Record<string, string | undefined> = process.env) {
  const stepSpecificModel = env[STEP_MODEL_ENV_KEYS[target]]
  return stepSpecificModel ?? env.AI_MODEL ?? DEFAULT_MODEL
}

function buildGateway(env: Record<string, string | undefined> = process.env) {
  const apiKey = readGatewayApiKey(env)
  return apiKey ? createGateway({ apiKey }) : gateway
}

export function getGenerationModel(target: GenerationModelTarget, env: Record<string, string | undefined> = process.env) {
  return buildGateway(env)(readModelId(target, env))
}

export function getGenerationModelId(target: GenerationModelTarget, env: Record<string, string | undefined> = process.env) {
  return readModelId(target, env)
}

export function getGatewayApiKey(env: Record<string, string | undefined> = process.env) {
  return readGatewayApiKey(env)
}
