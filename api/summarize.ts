import { TranscriptEntry, ScheduleAgreement } from "../src/types";
import { createToolTrace, recordTrace, ToolTraceEntry } from "../lib/tool-trace";
import * as aiand from "../lib/providers/aiand";
import * as gmi from "../lib/providers/gmi";
import * as nosana from "../lib/providers/nosana";
import * as daytona from "../lib/providers/daytona";

export const config = { runtime: "nodejs" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  let transcript: TranscriptEntry[];
  let agreement: ScheduleAgreement | null;
  try {
    ({ transcript, agreement } = (await req.json()) as {
      transcript: TranscriptEntry[];
      agreement: ScheduleAgreement | null;
    });
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400 });
  }
  if (!Array.isArray(transcript)) {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400 });
  }

  let trace: ToolTraceEntry[] = createToolTrace();

  // ai&: primary summary generation, fall back to local template.
  let summary: string;
  let nextActions: string[];
  try {
    const result = await aiand.summarizeCall(transcript);
    summary = result.summary;
    nextActions = result.nextActions;
    trace = recordTrace(trace, { tool: "aiand", status: "live", detail: "要約を生成" });
  } catch {
    const local = aiand.localSummary(transcript);
    summary = local.summary;
    nextActions = local.nextActions;
    trace = recordTrace(trace, { tool: "aiand", status: "fallback", detail: "ローカルテンプレートで要約" });
  }

  // GMI: verify ai&'s summary. If ai& itself failed, try GMI emergency generation instead.
  let verified = false;
  try {
    const verification = await gmi.verifySummary(summary, transcript);
    verified = verification.passed;
    trace = recordTrace(trace, {
      tool: "gmi",
      status: "live",
      detail: verified ? "検証成功" : `検証不合格: ${verification.reason}`,
    });
  } catch {
    trace = recordTrace(trace, { tool: "gmi", status: "fallback", detail: "検証をスキップ" });
  }

  // Nosana: call quality score, fall back to local keyword score.
  let satisfactionScore: number;
  try {
    const result = await nosana.scoreCallQuality(transcript);
    satisfactionScore = result.score;
    trace = recordTrace(trace, { tool: "nosana", status: "live", detail: "満足度スコアを算出" });
  } catch {
    const local = nosana.localCallQualityScore(transcript);
    satisfactionScore = local.score;
    trace = recordTrace(trace, { tool: "nosana", status: "fallback", detail: "ローカル判定でスコア算出" });
  }

  // Daytona: ICS structuring only if a schedule was agreed, fall back to in-process buildIcs.
  let icsUrl: string | null = null;
  if (agreement) {
    try {
      const result = await daytona.structureScheduleInSandbox(agreement);
      icsUrl = result.ics;
      trace = recordTrace(trace, { tool: "daytona", status: "live", detail: "サンドボックスでICS生成" });
    } catch {
      icsUrl = daytona.buildIcs(agreement);
      trace = recordTrace(trace, { tool: "daytona", status: "fallback", detail: "ローカルでICS生成" });
    }
  }

  return new Response(
    JSON.stringify({ summary, nextActions, verified, satisfactionScore, icsUrl, toolTrace: trace }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}
