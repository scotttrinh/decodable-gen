import { describe, expect, it } from "vitest"

import {
  getGatewayApiKey,
  getGenerationModelId,
} from "@/lib/ai-config"

describe("ai config", () => {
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
