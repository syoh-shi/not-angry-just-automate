import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

const PORT = Number(process.env.API_PORT ?? 8787);

const routes: Record<string, () => Promise<{ default: (req: Request) => Promise<Response> }>> = {
  "/api/session": () => import("../api/session"),
  "/api/analyze-image": () => import("../api/analyze-image"),
  "/api/summarize": () => import("../api/summarize"),
};

async function toWebRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }
  const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
  const url = `http://localhost:${PORT}${req.url}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
  }
  return new Request(url, {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
  });
}

async function sendWebResponse(res: ServerResponse, webRes: Response): Promise<void> {
  const headers: Record<string, string> = {};
  webRes.headers.forEach((value, key) => {
    headers[key] = value;
  });
  res.writeHead(webRes.status, headers);
  const buf = Buffer.from(await webRes.arrayBuffer());
  res.end(buf);
}

const server = createServer(async (req, res) => {
  const path = (req.url ?? "").split("?")[0];
  const loader = routes[path];
  if (!loader) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
    return;
  }
  try {
    const mod = await loader();
    const webReq = await toWebRequest(req);
    const webRes = await mod.default(webReq);
    await sendWebResponse(res, webRes);
  } catch (err) {
    console.error(`[dev-api-server] ${path} threw:`, err);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Internal server error" }));
  }
});

server.listen(PORT, () => {
  console.log(`[dev-api-server] listening on http://localhost:${PORT}`);
  console.log(`[dev-api-server] routes: ${Object.keys(routes).join(", ")}`);
});
