import { createCompatibleClient } from "./openai-compatible";
import { optionalEnv } from "../env";

export class ProviderUnavailableError extends Error {}

export async function extractVisualFeatures(imageBase64: string): Promise<{ description: string }> {
  const apiKey = optionalEnv("QWEN_API_KEY");
  const baseURL = optionalEnv("QWEN_BASE_URL");
  if (!apiKey || !baseURL) {
    throw new ProviderUnavailableError("Qwen Cloud key/base URL is not configured");
  }
  const client = createCompatibleClient({ apiKey, baseURL });
  if (!client) {
    throw new ProviderUnavailableError("Qwen Cloud key/base URL is not configured");
  }

  const response = await client.chat.completions.create({
    model: optionalEnv("QWEN_MODEL") ?? "qwen3.7-plus",
    temperature: 0,
    max_tokens: 300,
    messages: [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
          {
            type: "text",
            text: "この画像に写っている設置環境や契約書の要点を、短い日本語で説明してください。個人を特定する情報は含めないでください。",
          },
        ],
      },
    ],
  });

  return { description: response.choices[0].message.content ?? "" };
}
