import { requireEnv } from "../lib/env";

export const config = { runtime: "nodejs" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  let apiKey: string;
  try {
    apiKey = requireEnv("OPENAI_API_KEY");
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500 });
  }

  const model = process.env.OPENAI_REALTIME_MODEL ?? "gpt-realtime";

  const upstream = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session: { type: "realtime", model },
    }),
  });

  if (!upstream.ok) {
    const detail = await upstream.text();
    return new Response(
      JSON.stringify({ error: `Realtime session creation failed: ${detail}` }),
      { status: 502 }
    );
  }

  const data = (await upstream.json()) as {
    client_secret: { value: string; expires_at: number };
  };

  return new Response(
    JSON.stringify({
      client_secret: data.client_secret.value,
      expires_at: data.client_secret.expires_at,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}
