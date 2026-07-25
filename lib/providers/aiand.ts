import { createCompatibleClient, extractJsonObject } from "./openai-compatible";
import { optionalEnv } from "../env";
import { TranscriptEntry } from "../../src/types";

export class ProviderUnavailableError extends Error {}

function formatTranscript(transcript: TranscriptEntry[]): string {
  return transcript.map((e) => `${e.role === "agent" ? "AI" : "相手"}: ${e.text}`).join("\n");
}

export function localSummary(transcript: TranscriptEntry[]): {
  summary: string;
  nextActions: string[];
} {
  const counterpartLines = transcript.filter((e) => e.role === "counterpart").map((e) => e.text);
  const summary =
    counterpartLines.length > 0
      ? `通話が完了しました。相手の主な発言: ${counterpartLines.join(" / ")}`
      : "通話ログが空のため要約できませんでした。";
  return {
    summary,
    nextActions: ["合意内容を確認し、必要に応じて関係者に連絡してください。"],
  };
}

export async function summarizeCall(
  transcript: TranscriptEntry[]
): Promise<{ summary: string; nextActions: string[] }> {
  const apiKey = optionalEnv("AIAND_API_KEY");
  const client = createCompatibleClient({
    apiKey,
    baseURL: optionalEnv("AIAND_BASE_URL") ?? "https://api.aiand.com/v1",
  });
  if (!client) {
    throw new ProviderUnavailableError("ai& is not configured");
  }

  const response = await client.chat.completions.create({
    model: optionalEnv("AIAND_MODEL") ?? "deepseek-ai/deepseek-v4-pro",
    temperature: 0.2,
    max_tokens: 800,
    messages: [
      { role: "system", content: "Return valid JSON only." },
      {
        role: "user",
        content: `以下は依頼人の代理AIエージェントと電話相手との通話記録です。
日本語で簡潔な要約と、依頼人が次に取るべきアクションを最大3件生成してください。
JSON以外のテキストは出力しないでください。

出力形式:
{"summary": "...", "next_actions": ["...", "..."]}

通話記録:
${formatTranscript(transcript)}`,
      },
    ],
  });

  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  const summary = String(payload.summary ?? "");
  const nextActions = Array.isArray(payload.next_actions)
    ? payload.next_actions.map((a) => String(a))
    : [];
  if (!summary) {
    throw new Error("ai& returned an empty summary");
  }
  return { summary, nextActions };
}
