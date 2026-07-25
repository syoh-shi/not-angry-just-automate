import { extractVisualFeatures } from "../lib/providers/qwen";

export const config = { runtime: "nodejs" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }
  let imageBase64: string | undefined;
  try {
    ({ imageBase64 } = (await req.json()) as { imageBase64?: string });
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400 });
  }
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
