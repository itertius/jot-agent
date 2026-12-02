"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { CategoryIcon, colorVar } from "@/components/category-icon";
import { useI18n } from "@/components/i18n-provider";
import { Money, useMoney } from "@/components/money";
import { Progress } from "@/components/ui/progress";
import { categoryLabel, formatPct, pctChange } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BudgetStatus } from "@/server/budgets";
import type { Summary } from "@/server/summary";
import type { TransactionWithCategory } from "@/server/transactions";

export function Delta({ curr, prev, invert }: { curr: number; prev: number; invert?: boolean }) {
  const { locale, t } = useI18n();
  const ch = pctChange(curr, prev);
  if (ch === null) return <span className="text-xs text-muted-foreground">—</span>;
  const up = ch > 0;
  const good = invert ? !up : up;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", good ? "text-income" : "text-expense")}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {formatPct(Math.abs(ch), locale)}
      <span className="ml-1 font-normal text-muted-foreground">{t.common.vsPrevious}</span>
    </span>
  );
}

export function CategoryBreakdown({ items }: { items: Summary["byCategory"] }) {
  const { locale, t } = useI18n();
  const money = useMoney();
  const expenses = items.filter((c) => c.type === "expense");
  const total = expenses.reduce((a, c) => a + c.total, 0);
  if (!expenses.length) return <p className="py-8 text-center text-sm text-muted-foreground">{t.common.none}</p>;
  return (
    <ul className="space-y-3">
      {expenses.slice(0, 8).map((c) => (
        <li key={c.categoryId ?? "none"} className="flex items-center gap-3">
          <CategoryIcon icon={c.icon} color={c.color} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate">
                {c.categoryId ? categoryLabel(c, locale, c.name) : t.common.uncategorized}
              </span>
              <span className="shrink-0 tabular-nums">
                {money(c.total)}
                <span className="ml-2 text-xs text-muted-foreground">
                  {formatPct(total ? c.total / total : 0, locale)}
                </span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-[width] duration-700 ease-orbit"
                style={{ width: `${total ? (c.total / total) * 100 : 0}%`, backgroundColor: colorVar(c.color) }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BudgetBars({ items }: { items: BudgetStatus[] }) {
  const { locale, t } = useI18n();
  const money = useMoney();
  return (
    <ul className="space-y-4">
      {items.map((b) => {
        const over = b.ratio > 1;
        return (
          <li key={b.id} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className={cn("truncate", !b.categoryId && "font-semibold")}>
                {categoryLabel(b, locale, b.name)}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {t.budgets.spentOf(money(b.spent, { compact: true }), money(b.amount, { compact: true }))}
              </span>
            </div>
            <Progress
              value={Math.min(100, b.ratio * 100)}
              className={cn(
                "h-2",
                over ? "[&>*]:bg-destructive" : b.ratio >= 0.8 ? "[&>*]:bg-chart-2" : "[&>*]:bg-income",
              )}
            />
            <p className={cn("text-xs", over ? "text-destructive" : "text-muted-foreground")}>
              {over ? t.budgets.over(money(-b.remaining)) : t.budgets.left(money(b.remaining))}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function RecentList({ items }: { items: TransactionWithCategory[] }) {
  const { locale, t } = useI18n();
  const fmt = new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" });
  return (
    <ul className="divide-y">
      {items.map((tx) => (
        <li key={tx.id}>
          <Link
            href={`/transactions?edit=${tx.id}`}
            className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/60"
          >
            <CategoryIcon icon={tx.category?.icon} color={tx.category?.color} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {tx.counterparty || categoryLabel(tx.category, locale, t.common.uncategorized)}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {fmt.format(new Date(tx.occurredAt))} · {categoryLabel(tx.category, locale, t.common.uncategorized)}
                {tx.needsReview && <span className="ml-1 text-review">· {t.common.needsReview}</span>}
              </p>
            </div>
            <Money amount={tx.amount} currency={tx.currency} type={tx.type} className="text-sm font-semibold" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TopPayees({ items }: { items: Summary["topCounterparties"] }) {
  const money = useMoney();
  const { t } = useI18n();
  if (!items.length) return <p className="py-6 text-center text-sm text-muted-foreground">{t.common.none}</p>;
  return (
    <ol className="space-y-2.5">
      {items.map((p, i) => (
        <li key={p.counterparty ?? i} className="flex items-center gap-3 text-sm">
          <span className="w-4 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
          <span className="flex-1 truncate">{p.counterparty}</span>
          <span className="text-xs text-muted-foreground">×{p.n}</span>
          <span className="w-24 text-right tabular-nums">{money(p.total)}</span>
        </li>
      ))}
    </ol>
  );
}
