"use client";

import { Check, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setBudgetAction } from "@/app/actions/app";
import { CategoryIcon } from "@/components/category-icon";
import { useI18n } from "@/components/i18n-provider";
import { useMoney } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { categoryLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BudgetStatus } from "@/server/budgets";
import type { Category } from "@/server/categories";

function Row({
  label,
  icon,
  color,
  categoryId,
  status,
  spent,
  bold,
}: {
  label: string;
  icon?: string;
  color?: string;
  categoryId: string | null;
  status?: BudgetStatus;
  spent: number;
  bold?: boolean;
}) {
  const { t } = useI18n();
  const money = useMoney();
  const [value, setValue] = useState(status ? String(status.amount) : "");
  const [pending, start] = useTransition();
  const dirty = value !== (status ? String(status.amount) : "");
  const ratio = status ? status.ratio : 0;

  const save = () =>
    start(async () => {
      const res = await setBudgetAction(categoryId, Number(value || 0));
      if (res.ok) toast.success(t.common.saved);
      else toast.error(res.error);
    });

  return (
    <li className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[auto_1fr_12rem]">
      {icon ? <CategoryIcon icon={icon} color={color} /> : <span className="size-8" />}
      <div className="min-w-0 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className={cn("truncate", bold && "font-semibold")}>{label}</span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {status ? t.budgets.spentOf(money(spent), money(status.amount)) : money(spent)}
          </span>
        </div>
        {status && (
          <Progress
            value={Math.min(100, ratio * 100)}
            className={cn(
              "h-1.5",
              ratio > 1 ? "[&>*]:bg-destructive" : ratio >= 0.8 ? "[&>*]:bg-chart-2" : "[&>*]:bg-income",
            )}
          />
        )}
      </div>
      <form
        className="col-span-2 flex gap-2 sm:col-span-1"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Input
          type="number"
          inputMode="decimal"
          min="0"
          step="1"
          placeholder={t.budgets.amount}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="tabular-nums"
          aria-label={`${t.budgets.amount} ${label}`}
        />
        <Button
          type="submit"
          size="icon"
          variant={dirty ? "default" : "outline"}
          disabled={!dirty || pending}
          aria-label={t.common.save}
        >
          {pending ? <Loader2 className="animate-spin" /> : <Check />}
        </Button>
      </form>
    </li>
  );
}

export function BudgetEditor({
  categories,
  statuses,
  spentByCategory,
  totalSpent,
}: {
  categories: Category[];
  statuses: BudgetStatus[];
  spentByCategory: Record<string, number>;
  totalSpent: number;
}) {
  const { locale, t } = useI18n();
  const total = statuses.find((s) => s.categoryId === null);
  return (
    <div className="space-y-6">
      <ul>
        <Row label={t.budgets.total} categoryId={null} status={total} spent={totalSpent} bold />
      </ul>
      <div>
        <h3 className="mb-1 text-sm font-semibold text-muted-foreground">{t.budgets.perCategory}</h3>
        <ul className="divide-y">
          {categories
            .filter((c) => c.type === "expense")
            .map((c) => (
              <Row
                key={c.id}
                label={categoryLabel(c, locale, c.name)}
                icon={c.icon}
                color={c.color}
                categoryId={c.id}
                status={statuses.find((s) => s.categoryId === c.id)}
                spent={spentByCategory[c.id] ?? 0}
              />
            ))}
        </ul>
      </div>
    </div>
  );
}
