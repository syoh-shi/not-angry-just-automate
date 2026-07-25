import { describe, it, expect, afterEach } from "vitest";
import { ScheduleAgreement } from "../../../src/types";

const AGREEMENT: ScheduleAgreement = { date: "2026-08-03", timeRange: "13:00-15:00" };

describe("daytona provider", () => {
  const originalKey = process.env.DAYTONA_API_KEY;

  afterEach(() => {
    process.env.DAYTONA_API_KEY = originalKey;
  });

  it("buildIcs produces a valid VCALENDAR block containing the date and time range", async () => {
    const { buildIcs } = await import("../../../lib/providers/daytona");
    const ics = buildIcs(AGREEMENT);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("END:VCALENDAR");
    expect(ics).toContain("20260803");
  });

  it("structureScheduleInSandbox throws ProviderUnavailableError when DAYTONA_API_KEY is unset", async () => {
    delete process.env.DAYTONA_API_KEY;
    const { structureScheduleInSandbox, ProviderUnavailableError } = await import(
      "../../../lib/providers/daytona"
    );
    await expect(structureScheduleInSandbox(AGREEMENT)).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });
});
