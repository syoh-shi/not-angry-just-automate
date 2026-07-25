import { ToolTraceEntry } from "../../lib/tool-trace";

const LABELS: Record<string, string> = {
  realtime: "Realtime",
  qwen: "Qwen",
  aiand: "ai&",
  gmi: "GMI",
  nosana: "Nosana",
  daytona: "Daytona",
};

export function ToolTraceBar(props: { trace: ToolTraceEntry[] }) {
  return (
    <div>
      {props.trace.map((entry, i) => (
        <span key={i} data-status={entry.status}>
          {entry.status === "live" ? "●" : "○"} {LABELS[entry.tool]}: {entry.detail}
        </span>
      ))}
    </div>
  );
}
