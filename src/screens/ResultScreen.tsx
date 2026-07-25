import { TranscriptEntry } from "../types";

export interface SummarizeResult {
  summary: string;
  nextActions: string[];
  verified: boolean;
  satisfactionScore: number | null;
  icsUrl: string | null;
}

export function ResultScreen(props: { transcript: TranscriptEntry[]; result: SummarizeResult | null; loading: boolean }) {
  if (props.loading) {
    return <p>要約を生成中です…</p>;
  }
  if (!props.result) {
    return <p>結果がありません。</p>;
  }
  return (
    <div>
      <h2>通話の要約</h2>
      <p>{props.result.summary}</p>
      {props.result.verified && <p data-testid="verified-badge">✓ 検証済み</p>}
      <h3>次のアクション</h3>
      <ul>
        {props.result.nextActions.map((action, i) => (
          <li key={i}>{action}</li>
        ))}
      </ul>
      {props.result.satisfactionScore !== null && <p>対応品質スコア: {props.result.satisfactionScore}</p>}
      {props.result.icsUrl && <a href={props.result.icsUrl}>日程をカレンダーに追加</a>}
    </div>
  );
}
