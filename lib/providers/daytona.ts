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

const DAYTONA_SCRIPT_TEMPLATE = (dateArg: string, timeRangeArg: string) => `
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

print(build_ics("${dateArg}", "${timeRangeArg}"))
`.trim();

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
    const response = await sandbox.process.codeRun(
      DAYTONA_SCRIPT_TEMPLATE(agreement.date, agreement.timeRange)
    );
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
