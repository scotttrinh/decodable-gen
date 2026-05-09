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
  getAssetLanguageModel,
  getGatewayApiKey,
  getGenerationModelId,
  isMultimodalImageModel,
} from "@/lib/ai-config"

beforeEach(() => {
  vi.clearAllMocks()
})

describe("ai config", () => {
  it("detects multimodal gemini models correctly", () => {
    expect(isMultimodalImageModel("google/gemini-3.1-flash-image-preview")).toBe(true)
    expect(isMultimodalImageModel("openai/gpt-5.4-mini")).toBe(false)
  })

  it("uses the gateway language model factory for multimodal asset images", () => {
    const model = getAssetLanguageModel("page-illustration", {
      AI_GATEWAY_API_KEY: "gateway-key",
      AI_MODEL_PAGE_ILLUSTRATION: "google/gemini-3.1-flash-image-preview",
    })

    expect(aiMocks.createGateway).toHaveBeenCalledWith({ apiKey: "gateway-key" })
    expect(aiMocks.createGatewayProvider.languageModel).toHaveBeenCalledWith("google/gemini-3.1-flash-image-preview")
    expect(model).toEqual({ kind: "language-model" })
  })

  it("uses the gateway image model factory for asset images", () => {
    const model = getAssetImageModel("asset-character", {
      AI_GATEWAY_API_KEY: "gateway-key",
      AI_IMAGE_MODEL: "bytedance/seedream-5.0-lite",
    },)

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
      }),
    ).toBe("openai/gpt-5.5")
  })

  it("falls back to the shared model when a step override is not present", () => {
    expect(
      getGenerationModelId("outline", {
        AI_MODEL: "openai/gpt-5.4-mini",
      }),
    ).toBe("openai/gpt-5.4-mini")
  })

  it("reads the gateway key from either supported env var name", () => {
    expect(
      getGatewayApiKey({
        AI_GATEWAY_API_KEY: "gateway-key",
      }),
    ).toBe("gateway-key")

    expect(
      getGatewayApiKey({
        VERCEL_AI_GATEWAY_API_KEY: "legacy-key",
      }),
    ).toBe("legacy-key")
  })
})
