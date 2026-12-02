import { describe, expect, it } from "vitest";
import { isoWeekKey, localDate, localHour, periodRange, previousAnchor } from "@/lib/dates";
import { nextOccurrence } from "@/lib/recurrence";

const TZ = "Asia/Bangkok";

describe("periodRange (Asia/Bangkok)", () => {
  it("day boundaries are local midnight", () => {
    const r = periodRange("day", "2026-12-03", TZ);
    expect(r.from.toISOString()).toBe("2026-12-02T17:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-12-03T17:00:00.000Z");
  });
  it("month covers whole month", () => {
    const r = periodRange("month", "2026-02-14", TZ);
    expect(r.startLocal).toBe("2026-02-01");
    expect(r.endLocal).toBe("2026-02-28");
    expect(r.from.toISOString()).toBe("2026-01-31T17:00:00.000Z");
  });
  it("weeks start Monday", () => {
    const r = periodRange("week", "2026-12-03", TZ); // Thursday
    expect(r.startLocal).toBe("2026-11-30");
    expect(r.endLocal).toBe("2026-12-06");
  });
  it("instant anchors use local date", () => {
    // 2026-12-03 18:30 UTC is already Dec 4 in Bangkok.
    const r = periodRange("day", new Date("2026-12-03T18:30:00Z"), TZ);
    expect(r.startLocal).toBe("2026-12-04");
  });
});

describe("helpers", () => {
  it("localDate/localHour", () => {
    const at = new Date("2026-12-03T14:00:00Z");
    expect(localDate(at, TZ)).toBe("2026-12-03");
    expect(localHour(at, TZ)).toBe(21);
  });
  it("previousAnchor", () => {
    expect(previousAnchor("month", "2026-01-01")).toBe("2025-12-01");
    expect(previousAnchor("week", "2026-11-30")).toBe("2026-11-23");
  });
  it("isoWeekKey", () => {
    expect(isoWeekKey("2026-12-03")).toBe("2026-W49");
    expect(isoWeekKey("2027-01-01")).toBe("2026-W53");
  });
});

describe("nextOccurrence", () => {
  it("monthly clamps to month length", () => {
    expect(nextOccurrence("monthly", 31, "2026-02-10")).toBe("2026-02-28");
    expect(nextOccurrence("monthly", 31, "2026-03-01")).toBe("2026-03-31");
  });
  it("monthly rolls to next month when day passed", () => {
    expect(nextOccurrence("monthly", 5, "2026-12-06")).toBe("2027-01-05");
    expect(nextOccurrence("monthly", 5, "2026-12-05")).toBe("2026-12-05");
  });
  it("weekly finds the next weekday", () => {
    expect(nextOccurrence("weekly", 1, "2026-12-03")).toBe("2026-12-07"); // Thu -> Mon
    expect(nextOccurrence("weekly", 4, "2026-12-03")).toBe("2026-12-03");
  });
});
