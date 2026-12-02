"use client";

import { useI18n, usePrefs } from "@/components/i18n-provider";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Money({
  amount,
  currency,
  type,
  compact,
  className,
}: {
  amount: number;
  currency?: string;
  type?: "income" | "expense";
  compact?: boolean;
  className?: string;
}) {
  const { locale } = useI18n();
  const prefs = usePrefs();
  const signed = type === "expense" ? -amount : amount;
  return (
    <span
      className={cn(
        "tabular-nums",
        type === "income" && "text-income",
        type === "expense" && "text-foreground",
        className,
      )}
    >
      {formatMoney(type ? signed : amount, currency ?? prefs.currency, locale, { compact, sign: type === "income" })}
    </span>
  );
}

export function useMoney() {
  const { locale } = useI18n();
  const { currency } = usePrefs();
  return (n: number, opts?: { compact?: boolean; currency?: string }) =>
    formatMoney(n, opts?.currency ?? currency, locale, { compact: opts?.compact });
}
