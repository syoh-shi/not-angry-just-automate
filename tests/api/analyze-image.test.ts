import { describe, it, expect, vi, afterEach } from "vitest";

const { extractVisualFeatures } = vi.hoisted(() => ({
  extractVisualFeatures: vi.fn(),
}));

vi.mock("../../lib/providers/qwen", () => ({
  extractVisualFeatures,
}));

describe("POST /api/analyze-image", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns 405 for non-POST requests", async () => {
    const { default: handler } = await import("../../api/analyze-image");
    const res = await handler(new Request("http://localhost/api/analyze-image", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("returns 400 for a POST with a malformed JSON body", async () => {
    const { default: handler } = await import("../../api/analyze-image");
    const res = await handler(
      new Request("http://localhost/api/analyze-image", {
        method: "POST",
        body: "{not valid json",
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeTruthy();
  });

  it("returns 400 for a POST with valid JSON but missing imageBase64", async () => {
    const { default: handler } = await import("../../api/analyze-image");
    const res = await handler(
      new Request("http://localhost/api/analyze-image", {
        method: "POST",
        body: JSON.stringify({}),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeTruthy();
  });

  it("returns 200 with fallback source when extractVisualFeatures throws", async () => {
    extractVisualFeatures.mockRejectedValueOnce(new Error("provider down"));
    const { default: handler } = await import("../../api/analyze-image");
    const res = await handler(
      new Request("http://localhost/api/analyze-image", {
        method: "POST",
        body: JSON.stringify({ imageBase64: "abc123" }),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ description: "", source: "fallback" });
  });

  it("returns 200 with live source when extractVisualFeatures succeeds", async () => {
    extractVisualFeatures.mockResolvedValueOnce({ description: "a router on a desk" });
    const { default: handler } = await import("../../api/analyze-image");
    const res = await handler(
      new Request("http://localhost/api/analyze-image", {
        method: "POST",
        body: JSON.stringify({ imageBase64: "abc123" }),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ description: "a router on a desk", source: "live" });
  });
});
