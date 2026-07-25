import { describe, it, expect, vi, afterEach } from "vitest";

const TRANSCRIPT = [{ role: "counterpart", text: "8月3日13時から工事可能です。", timestamp: 1 }];
const AGREEMENT = { date: "2026-08-03", timeRange: "13:00-15:00" };

describe("POST /api/summarize", () => {
  afterEach(() => {
    vi.doUnmock("../../lib/providers/aiand");
    vi.doUnmock("../../lib/providers/gmi");
    vi.doUnmock("../../lib/providers/nosana");
    vi.doUnmock("../../lib/providers/daytona");
    vi.resetModules();
  });

  it("returns 405 for non-POST requests", async () => {
    const { default: handler } = await import("../../api/summarize");
    const res = await handler(new Request("http://localhost/api/summarize", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("returns 400 for a POST with a malformed JSON body", async () => {
    const { default: handler } = await import("../../api/summarize");
    const res = await handler(
      new Request("http://localhost/api/summarize", {
        method: "POST",
        body: "{not valid json",
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeTruthy();
  });

  it("returns 400 for a POST with valid JSON but a missing/wrong-type transcript field", async () => {
    const { default: handler } = await import("../../api/summarize");
    const res = await handler(
      new Request("http://localhost/api/summarize", {
        method: "POST",
        body: JSON.stringify({ transcript: null, agreement: null }),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeTruthy();
  });

  it("falls back to local summary/score/ICS when every sponsor tool is unconfigured, and records fallback trace entries", async () => {
    vi.doMock("../../lib/providers/aiand", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/aiand")>(
        "../../lib/providers/aiand"
      );
      return {
        ...actual,
        summarizeCall: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });
    vi.doMock("../../lib/providers/gmi", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/gmi")>(
        "../../lib/providers/gmi"
      );
      return {
        ...actual,
        verifySummary: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
        emergencyGenerate: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });
    vi.doMock("../../lib/providers/nosana", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/nosana")>(
        "../../lib/providers/nosana"
      );
      return {
        ...actual,
        scoreCallQuality: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });
    vi.doMock("../../lib/providers/daytona", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/daytona")>(
        "../../lib/providers/daytona"
      );
      return {
        ...actual,
        structureScheduleInSandbox: vi
          .fn()
          .mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });

    const { default: handler } = await import("../../api/summarize");
    const res = await handler(
      new Request("http://localhost/api/summarize", {
        method: "POST",
        body: JSON.stringify({ transcript: TRANSCRIPT, agreement: AGREEMENT }),
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary.length).toBeGreaterThan(0);
    expect(body.verified).toBe(false);
    expect(body.satisfactionScore).toBeGreaterThanOrEqual(0);
    expect(body.icsUrl).toContain("BEGIN:VCALENDAR");
    expect(body.toolTrace).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tool: "aiand", status: "fallback" }),
        expect.objectContaining({ tool: "gmi", status: "fallback" }),
        expect.objectContaining({ tool: "nosana", status: "fallback" }),
        expect.objectContaining({ tool: "daytona", status: "fallback" }),
      ])
    );
  });
});
