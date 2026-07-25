import { createCompatibleClient, extractJsonObject } from "./openai-compatible";
import { optionalEnv } from "../env";
import { TranscriptEntry } from "../../src/types";

export class ProviderUnavailableError extends Error {}

function formatTranscript(transcript: TranscriptEntry[]): string {
  return transcript.map((e) => `${e.role === "agent" ? "AI" : "相手"}: ${e.text}`).join("\n");
}

function client() {
  return createCompatibleClient({
    apiKey: optionalEnv("GMI_API_KEY"),
    baseURL: optionalEnv("GMI_BASE_URL") ?? "https://api.gmi-serving.com/v1",
  });
}

export async function verifySummary(
  summary: string,
  transcript: TranscriptEntry[]
): Promise<{ passed: boolean; reason: string }> {
  const c = client();
  if (!c) {
    throw new ProviderUnavailableError("GMI Cloud is not configured");
  }
  const response = await c.chat.completions.create({
    model: optionalEnv("GMI_MODEL") ?? "meta-llama/Llama-3.3-70B-Instruct",
    temperature: 0,
    max_tokens: 400,
    messages: [
      { role: "system", content: "You are an independent factuality verifier. Return JSON only." },
      {
        role: "user",
        content: `通話記録と、その要約を比較し、要約が通話記録の内容と矛盾していないか判定してください。
JSON以外は出力しないでください。
出力形式: {"pass": true, "reason": "短い日本語の理由"}

通話記録:
${formatTranscript(transcript)}

要約:
${summary}`,
      },
    ],
  });
  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  return { passed: payload.pass === true, reason: String(payload.reason ?? "") };
}

export async function emergencyGenerate(
  transcript: TranscriptEntry[]
): Promise<{ summary: string; nextActions: string[] }> {
  const c = client();
  if (!c) {
    throw new ProviderUnavailableError("GMI Cloud is not configured");
  }
  const response = await c.chat.completions.create({
    model: optionalEnv("GMI_MODEL") ?? "meta-llama/Llama-3.3-70B-Instruct",
    temperature: 0.2,
    max_tokens: 800,
    messages: [
      { role: "system", content: "Return valid JSON only." },
      {
        role: "user",
        content: `以下の通話記録を日本語で要約し、次のアクションを最大3件挙げてください。
出力形式: {"summary": "...", "next_actions": ["...", "..."]}

通話記録:
${formatTranscript(transcript)}`,
      },
    ],
  });
  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  return {
    summary: String(payload.summary ?? ""),
    nextActions: Array.isArray(payload.next_actions) ? payload.next_actions.map((a) => String(a)) : [],
  };
}
