import { describe, it, expect } from "vitest";
import { createToolTrace, recordTrace, type ToolTraceEntry } from "../../lib/tool-trace";

describe("tool-trace", () => {
  it("starts empty", () => {
    expect(createToolTrace()).toEqual([]);
  });

  it("records an entry without mutating the original array", () => {
    const original = createToolTrace();
    const entry: ToolTraceEntry = { tool: "aiand", status: "live", detail: "summary generated" };
    const updated = recordTrace(original, entry);

    expect(original).toEqual([]);
    expect(updated).toEqual([entry]);
  });

  it("appends to an existing trace in order", () => {
    const first: ToolTraceEntry = { tool: "qwen", status: "fallback", detail: "no image provided" };
    const second: ToolTraceEntry = { tool: "aiand", status: "live", detail: "summary generated" };
    const trace = recordTrace(recordTrace(createToolTrace(), first), second);

    expect(trace).toEqual([first, second]);
  });
});
