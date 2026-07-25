import { extractVisualFeatures } from "../lib/providers/qwen";

export const config = { runtime: "edge" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }
  const { imageBase64 } = (await req.json()) as { imageBase64?: string };
  if (!imageBase64) {
    return new Response(JSON.stringify({ error: "imageBase64 is required" }), { status: 400 });
  }

  try {
    const { description } = await extractVisualFeatures(imageBase64);
    return new Response(JSON.stringify({ description, source: "live" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ description: "", source: "fallback" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
}
