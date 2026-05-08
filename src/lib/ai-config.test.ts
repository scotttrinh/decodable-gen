import { beforeEach, describe, expect, it, vi } from "vitest"

const aiMocks = vi.hoisted(() => {
  const createGatewayProvider = {
    languageModel: vi.fn(() => ({ kind: "language-model" })),
    imageModel: vi.fn(() => ({ kind: "image-model" })),
  }

  const gatewayProvider = {
    languageModel: vi.fn(() => ({ kind: "global-language-model" })),
    imageModel: vi.fn(() => ({ kind: "global-image-model" })),
  }

  const createGateway = vi.fn(() => createGatewayProvider)

  return {
    createGateway,
    createGatewayProvider,
    gatewayProvider,
  }
})

vi.mock("ai", () => ({
  createGateway: aiMocks.createGateway,
  gateway: aiMocks.gatewayProvider,
}))

import {
  getAssetImageModel,
  getGatewayApiKey,
  getGenerationModelId,
} from "@/lib/ai-config"

beforeEach(() => {
  vi.clearAllMocks()
})

describe("ai config", () => {
  it("uses the gateway image model factory for asset images", () => {
    const model = getAssetImageModel("asset-character", {
      AI_GATEWAY_API_KEY: "gateway-key",
      AI_IMAGE_MODEL: "bytedance/seedream-5.0-lite",
    } as NodeJS.ProcessEnv)

    expect(aiMocks.createGateway).toHaveBeenCalledWith({ apiKey: "gateway-key" })
    expect(aiMocks.createGatewayProvider.imageModel).toHaveBeenCalledWith("bytedance/seedream-5.0-lite")
    expect(aiMocks.createGatewayProvider.languageModel).not.toHaveBeenCalled()
    expect(model).toEqual({ kind: "image-model" })
  })

  it("prefers step-specific models over the shared default", () => {
    expect(
      getGenerationModelId("pages", {
        AI_MODEL: "openai/gpt-5.4-mini",
        AI_MODEL_PAGES: "openai/gpt-5.5",
      } as NodeJS.ProcessEnv),
    ).toBe("openai/gpt-5.5")
  })

  it("falls back to the shared model when a step override is not present", () => {
    expect(
      getGenerationModelId("outline", {
        AI_MODEL: "openai/gpt-5.4-mini",
      } as NodeJS.ProcessEnv),
    ).toBe("openai/gpt-5.4-mini")
  })

  it("reads the gateway key from either supported env var name", () => {
    expect(
      getGatewayApiKey({
        AI_GATEWAY_API_KEY: "gateway-key",
      } as NodeJS.ProcessEnv),
    ).toBe("gateway-key")

    expect(
      getGatewayApiKey({
        VERCEL_AI_GATEWAY_API_KEY: "legacy-key",
      } as NodeJS.ProcessEnv),
    ).toBe("legacy-key")
  })
})
