export type ToolName = "realtime" | "qwen" | "aiand" | "gmi" | "nosana" | "daytona";

export interface ToolTraceEntry {
  tool: ToolName;
  status: "live" | "fallback";
  detail: string;
}

export function createToolTrace(): ToolTraceEntry[] {
  return [];
}

export function recordTrace(
  trace: ToolTraceEntry[],
  entry: ToolTraceEntry
): ToolTraceEntry[] {
  return [...trace, entry];
}
