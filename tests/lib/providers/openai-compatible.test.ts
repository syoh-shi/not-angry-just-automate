import { describe, it, expect } from "vitest";
import { createCompatibleClient, extractJsonObject } from "../../../lib/providers/openai-compatible";

describe("createCompatibleClient", () => {
  it("returns null when apiKey is missing", () => {
    expect(createCompatibleClient({ apiKey: undefined, baseURL: "https://example.com/v1" })).toBeNull();
  });

  it("returns null when apiKey is empty string", () => {
    expect(createCompatibleClient({ apiKey: "", baseURL: "https://example.com/v1" })).toBeNull();
  });

  it("returns a client when apiKey is present", () => {
    const client = createCompatibleClient({ apiKey: "sk-test", baseURL: "https://example.com/v1" });
    expect(client).not.toBeNull();
  });
});

describe("extractJsonObject", () => {
  it("parses a bare JSON object", () => {
    expect(extractJsonObject('{"a": 1}')).toEqual({ a: 1 });
  });

  it("strips markdown code fences", () => {
    expect(extractJsonObject('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
  });

  it("extracts JSON from surrounding prose", () => {
    expect(extractJsonObject('Here is the result: {"a": 1} — done.')).toEqual({ a: 1 });
  });

  it("throws when no JSON object is present", () => {
    expect(() => extractJsonObject("no json here")).toThrow(
      "Model response did not contain a JSON object"
    );
  });
});
