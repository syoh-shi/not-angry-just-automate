import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("POST /api/session", () => {
  const originalKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    process.env.OPENAI_API_KEY = "sk-test-key";
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("returns 405 for non-POST requests", async () => {
    const { default: handler } = await import("../../api/session");
    const res = await handler(new Request("http://localhost/api/session", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("returns 500 when OPENAI_API_KEY is missing", async () => {
    delete process.env.OPENAI_API_KEY;
    vi.resetModules();
    const { default: handler } = await import("../../api/session");
    const res = await handler(new Request("http://localhost/api/session", { method: "POST" }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toContain("OPENAI_API_KEY");
  });

  it("returns a client_secret on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ client_secret: { value: "ek_test_123", expires_at: 1234567890 } }),
          { status: 200 }
        )
      )
    );
    vi.resetModules();
    process.env.OPENAI_API_KEY = "sk-test-key";
    const { default: handler } = await import("../../api/session");
    const res = await handler(new Request("http://localhost/api/session", { method: "POST" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.client_secret).toBe("ek_test_123");
    expect(body.expires_at).toBe(1234567890);
  });
});
