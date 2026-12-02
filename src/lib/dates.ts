import { addDays, addMonths, addWeeks, addYears, startOfMonth, startOfWeek, startOfYear } from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

export type Period = "day" | "week" | "month" | "year";

/** Local calendar date (yyyy-MM-dd) of an instant in a timezone. */
export function localDate(at: Date, tz: string): string {
  return formatInTimeZone(at, tz, "yyyy-MM-dd");
}

/** Hour 0-23 of an instant in a timezone. */
export function localHour(at: Date, tz: string): number {
  return Number(formatInTimeZone(at, tz, "H"));
}

/**
 * UTC [start, end) range of the period containing `anchor` (a local yyyy-MM-dd
 * date or an instant) in timezone `tz`. Weeks start Monday.
 */
export function periodRange(period: Period, anchor: Date | string, tz: string) {
  const local = typeof anchor === "string" ? new Date(`${anchor}T00:00:00`) : toZonedTime(anchor, tz);
  let start: Date;
  let end: Date;
  switch (period) {
    case "day":
      start = new Date(local.getFullYear(), local.getMonth(), local.getDate());
      end = addDays(start, 1);
      break;
    case "week":
      start = startOfWeek(local, { weekStartsOn: 1 });
      end = addWeeks(start, 1);
      break;
    case "month":
      start = startOfMonth(local);
      end = addMonths(start, 1);
      break;
    case "year":
      start = startOfYear(local);
      end = addYears(start, 1);
      break;
  }
  return {
    from: fromZonedTime(start, tz),
    to: fromZonedTime(end, tz),
    startLocal: formatYmd(start),
    endLocal: formatYmd(addDays(end, -1)),
  };
}

/** Same-length period immediately before. */
export function previousAnchor(period: Period, startLocal: string): string {
  const d = new Date(`${startLocal}T00:00:00`);
  const prev =
    period === "day"
      ? addDays(d, -1)
      : period === "week"
        ? addWeeks(d, -1)
        : period === "month"
          ? addMonths(d, -1)
          : addYears(d, -1);
  return formatYmd(prev);
}

export function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** ISO week key like 2026-W49 for a local date. */
export function isoWeekKey(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(((d.getTime() - firstThursday.getTime()) / 86_400_000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
