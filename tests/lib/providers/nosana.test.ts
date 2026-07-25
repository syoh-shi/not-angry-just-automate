import { describe, it, expect, afterEach } from "vitest";
import { TranscriptEntry } from "../../../src/types";

const POSITIVE_TRANSCRIPT: TranscriptEntry[] = [
  { role: "counterpart", text: "かしこまりました、承知しました。ご丁寧にありがとうございます。", timestamp: 1 },
];
const NEUTRAL_TRANSCRIPT: TranscriptEntry[] = [
  { role: "counterpart", text: "そうですか。", timestamp: 1 },
];

describe("nosana provider", () => {
  const originalEndpoint = process.env.NOSANA_ENDPOINT;

  afterEach(() => {
    process.env.NOSANA_ENDPOINT = originalEndpoint;
  });

  it("scoreCallQuality throws ProviderUnavailableError when NOSANA_ENDPOINT is unset", async () => {
    delete process.env.NOSANA_ENDPOINT;
    const { scoreCallQuality, ProviderUnavailableError } = await import(
      "../../../lib/providers/nosana"
    );
    await expect(scoreCallQuality(POSITIVE_TRANSCRIPT)).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it("localCallQualityScore scores a transcript with polite keywords higher than a neutral one", async () => {
    const { localCallQualityScore } = await import("../../../lib/providers/nosana");
    const positive = localCallQualityScore(POSITIVE_TRANSCRIPT);
    const neutral = localCallQualityScore(NEUTRAL_TRANSCRIPT);
    expect(positive.score).toBeGreaterThan(neutral.score);
    expect(positive.score).toBeLessThanOrEqual(100);
    expect(neutral.score).toBeGreaterThanOrEqual(0);
  });
});
