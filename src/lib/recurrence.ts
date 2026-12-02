import { formatYmd } from "./dates";

/** Next date (>= from, local yyyy-MM-dd) that matches the rule. */
export function nextOccurrence(frequency: "weekly" | "monthly", dayOf: number, fromYmd: string): string {
  const d = new Date(`${fromYmd}T00:00:00`);
  if (frequency === "weekly") {
    const diff = (dayOf - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + diff);
    return formatYmd(d);
  }
  const clamp = (y: number, m: number) => Math.min(dayOf, new Date(y, m + 1, 0).getDate());
  let y = d.getFullYear();
  let m = d.getMonth();
  if (d.getDate() > clamp(y, m)) {
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return formatYmd(new Date(y, m, clamp(y, m)));
}

export function dayAfter(ymd: string) {
  const d = new Date(`${ymd}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return formatYmd(d);
}
