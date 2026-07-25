import { describe, it, expect, afterEach } from "vitest";
import { TranscriptEntry } from "../../../src/types";

const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { role: "counterpart", text: "8月3日13時から工事可能です。", timestamp: 1 },
];

describe("gmi provider", () => {
  const originalKey = process.env.GMI_API_KEY;

  afterEach(() => {
    process.env.GMI_API_KEY = originalKey;
  });

  it("verifySummary throws ProviderUnavailableError when GMI_API_KEY is unset", async () => {
    delete process.env.GMI_API_KEY;
    const { verifySummary, ProviderUnavailableError } = await import("../../../lib/providers/gmi");
    await expect(verifySummary("要約テキスト", SAMPLE_TRANSCRIPT)).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it("emergencyGenerate throws ProviderUnavailableError when GMI_API_KEY is unset", async () => {
    delete process.env.GMI_API_KEY;
    const { emergencyGenerate, ProviderUnavailableError } = await import("../../../lib/providers/gmi");
    await expect(emergencyGenerate(SAMPLE_TRANSCRIPT)).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
});
