import { createCompatibleClient, extractJsonObject } from "./openai-compatible";
import { optionalEnv } from "../env";
import { TranscriptEntry } from "../../src/types";

export class ProviderUnavailableError extends Error {}

const POSITIVE_KEYWORDS = ["ありがとう", "かしこまりました", "承知しました", "喜んで"];
const NEGATIVE_KEYWORDS = ["困ります", "無理です", "できません", "お断り"];

function formatTranscript(transcript: TranscriptEntry[]): string {
  return transcript.map((e) => `${e.role === "agent" ? "AI" : "相手"}: ${e.text}`).join("\n");
}

export function localCallQualityScore(transcript: TranscriptEntry[]): {
  score: number;
  reason: string;
} {
  const text = transcript.map((e) => e.text).join(" ");
  const positiveHits = POSITIVE_KEYWORDS.filter((kw) => text.includes(kw)).length;
  const negativeHits = NEGATIVE_KEYWORDS.filter((kw) => text.includes(kw)).length;
  const score = Math.max(0, Math.min(100, 50 + positiveHits * 15 - negativeHits * 20));
  return {
    score,
    reason: `丁寧語一致 ${positiveHits}件 / 否定語一致 ${negativeHits}件（ローカル判定）`,
  };
}

export async function scoreCallQuality(
  transcript: TranscriptEntry[]
): Promise<{ score: number; reason: string }> {
  const endpoint = optionalEnv("NOSANA_ENDPOINT");
  if (!endpoint) {
    throw new ProviderUnavailableError("Nosana endpoint is not configured");
  }
  const baseURL = endpoint.replace(/\/$/, "").endsWith("/v1") ? endpoint : `${endpoint.replace(/\/$/, "")}/v1`;
  const client = createCompatibleClient({
    apiKey: optionalEnv("NOSANA_API_KEY") ?? "nosana-endpoint",
    baseURL,
  });
  if (!client) {
    throw new ProviderUnavailableError("Nosana endpoint is not configured");
  }

  const response = await client.chat.completions.create({
    model: optionalEnv("NOSANA_MODEL") ?? "call-quality-specialist",
    temperature: 0,
    max_tokens: 200,
    messages: [
      { role: "system", content: "Return valid JSON only." },
      {
        role: "user",
        content: `通話記録の対応品質を0から100で採点し、短い日本語の理由を1つ添えてください。
出力形式: {"score": 0, "reason": "..."}

通話記録:
${formatTranscript(transcript)}`,
      },
    ],
  });

  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  const score = Number(payload.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new Error("Nosana returned an out-of-range score");
  }
  return { score, reason: String(payload.reason ?? "") };
}
