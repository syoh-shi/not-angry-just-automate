import { optionalEnv } from "../env";
import { ScheduleAgreement } from "../../src/types";

export class ProviderUnavailableError extends Error {}

export function buildIcs(agreement: ScheduleAgreement): string {
  const dateCompact = agreement.date.replace(/-/g, "");
  const [startTime] = agreement.timeRange.split("-");
  const startCompact = `${dateCompact}T${startTime.replace(":", "")}00`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `SUMMARY:Wi-Fi工事`,
    `DTSTART:${startCompact}`,
    `DESCRIPTION:合意した時間帯 ${agreement.timeRange}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\n");
}

// The untrusted agreement (LLM tool-call arguments captured live during a
// voice call) must never be spliced into Python source text. Instead it is
// JSON-encoded and base64-encoded here; the base64 alphabet contains no
// quote/backslash/newline characters, so it cannot break out of the Python
// string literal it is embedded in. The sandboxed script decodes it back
// into data with base64.b64decode + json.loads and never evaluates it as code.
const DAYTONA_SCRIPT_TEMPLATE = (agreement: ScheduleAgreement) => {
  const payloadJson = JSON.stringify({
    date: agreement.date,
    time_range: agreement.timeRange,
  });
  const payloadB64 = Buffer.from(payloadJson, "utf-8").toString("base64");
  return `
import base64, json

payload = json.loads(base64.b64decode("${payloadB64}").decode("utf-8"))

def build_ics(date, time_range):
    date_compact = date.replace("-", "")
    start_time = time_range.split("-")[0]
    start_compact = date_compact + "T" + start_time.replace(":", "") + "00"
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "BEGIN:VEVENT",
        "SUMMARY:Wi-Fi工事",
        "DTSTART:" + start_compact,
        "DESCRIPTION:合意した時間帯 " + time_range,
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return "\\n".join(lines)

print(build_ics(payload["date"], payload["time_range"]))
`.trim();
};

export async function structureScheduleInSandbox(
  agreement: ScheduleAgreement
): Promise<{ ics: string; ranViaSandbox: boolean }> {
  const apiKey = optionalEnv("DAYTONA_API_KEY");
  if (!apiKey) {
    throw new ProviderUnavailableError("Daytona is not configured");
  }

  const { Daytona } = await import("@daytona/sdk");
  const daytona = new Daytona({
    apiKey,
    apiUrl: optionalEnv("DAYTONA_API_URL") ?? "https://app.daytona.io/api",
    target: optionalEnv("DAYTONA_TARGET"),
  });

  let sandbox;
  try {
    sandbox = await daytona.create();
    const response = await sandbox.process.codeRun(DAYTONA_SCRIPT_TEMPLATE(agreement));
    if (response.exitCode !== 0) {
      throw new Error(`Daytona exit code: ${response.exitCode}`);
    }
    return { ics: response.result.trim(), ranViaSandbox: true };
  } finally {
    if (sandbox) {
      await daytona.delete(sandbox).catch(() => {});
    }
  }
}
