import { describe, it, expect, afterEach } from "vitest";

describe("qwen provider", () => {
  const originalKey = process.env.QWEN_API_KEY;
  const originalBase = process.env.QWEN_BASE_URL;

  afterEach(() => {
    process.env.QWEN_API_KEY = originalKey;
    process.env.QWEN_BASE_URL = originalBase;
  });

  it("throws ProviderUnavailableError when QWEN_API_KEY is unset", async () => {
    delete process.env.QWEN_API_KEY;
    const { extractVisualFeatures, ProviderUnavailableError } = await import(
      "../../../lib/providers/qwen"
    );
    await expect(extractVisualFeatures("base64data")).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it("throws ProviderUnavailableError when QWEN_BASE_URL is unset", async () => {
    process.env.QWEN_API_KEY = "test-key";
    delete process.env.QWEN_BASE_URL;
    const { extractVisualFeatures, ProviderUnavailableError } = await import(
      "../../../lib/providers/qwen"
    );
    await expect(extractVisualFeatures("base64data")).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });
});
