import type { Locale } from "./i18n";

export function formatMoney(
  amount: number,
  currency = "THB",
  locale: Locale = "en",
  opts: { compact?: boolean; sign?: boolean } = {},
) {
  const fmt = new Intl.NumberFormat(locale === "th" ? "th-TH" : "en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    notation: opts.compact ? "compact" : "standard",
    minimumFractionDigits: opts.compact ? 0 : 2,
    maximumFractionDigits: 2,
    signDisplay: opts.sign ? "exceptZero" : "auto",
  });
  return fmt.format(amount);
}

export function formatDate(d: Date | string, timeZone: string, locale: Locale = "en", withTime = false) {
  return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(d));
}

export function formatPct(r: number | null, locale: Locale = "en") {
  if (r === null || !Number.isFinite(r)) return "—";
  return new Intl.NumberFormat(locale === "th" ? "th-TH" : "en-US", {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(r);
}

export function pctChange(curr: number, prev: number) {
  if (prev === 0) return null;
  return (curr - prev) / prev;
}

export function categoryLabel(
  c: { name: string; nameTh?: string | null } | null | undefined,
  locale: Locale,
  fallback: string,
) {
  if (!c) return fallback;
  return locale === "th" && c.nameTh ? c.nameTh : c.name;
}
