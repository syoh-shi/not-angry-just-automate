import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TranscriptEntry } from "../../../src/types";

const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { role: "agent", text: "本人確認のため契約番号を教えてください。", timestamp: 1 },
  { role: "counterpart", text: "はい、12345です。8月3日13時から工事可能です。", timestamp: 2 },
];

describe("aiand provider", () => {
  const originalKey = process.env.AIAND_API_KEY;

  afterEach(() => {
    process.env.AIAND_API_KEY = originalKey;
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("localSummary returns a deterministic non-empty summary", async () => {
    const { localSummary } = await import("../../../lib/providers/aiand");
    const result = localSummary(SAMPLE_TRANSCRIPT);
    expect(result.summary.length).toBeGreaterThan(0);
    expect(Array.isArray(result.nextActions)).toBe(true);
  });

  it("summarizeCall throws ProviderUnavailableError when AIAND_API_KEY is unset", async () => {
    delete process.env.AIAND_API_KEY;
    const { summarizeCall, ProviderUnavailableError } = await import("../../../lib/providers/aiand");
    await expect(summarizeCall(SAMPLE_TRANSCRIPT)).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
});
