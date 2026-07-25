import { TranscriptEntry } from "../types";

export function TranscriptLog(props: { entries: TranscriptEntry[] }) {
  return (
    <div>
      {props.entries.map((entry, i) => (
        <p key={i} data-role={entry.role}>
          <strong>{entry.role === "agent" ? "AIエージェント" : "相手"}:</strong> {entry.text}
        </p>
      ))}
    </div>
  );
}
