"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createRecurringAction, deleteRecurringAction, toggleRecurringAction } from "@/app/actions/app";
import { CategoryIcon } from "@/components/category-icon";
import { CategorySelect } from "@/components/category-select";
import { useI18n, usePrefs } from "@/components/i18n-provider";
import { Money } from "@/components/money";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { categoryLabel, formatDate } from "@/lib/format";
import type { Category } from "@/server/categories";
import type { RecurringRule } from "@/server/recurring";

export function RecurringList({ rules, categories }: { rules: RecurringRule[]; categories: Category[] }) {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const catById = new Map(categories.map((c) => [c.id, c]));

  const when = (r: RecurringRule) =>
    r.frequency === "monthly"
      ? `${t.budgets.monthly} · ${r.dayOf}`
      : `${t.budgets.weekly} · ${t.budgets.weekdays[r.dayOf]}`;

  return (
    <div className="space-y-3">
      {rules.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t.budgets.noRecurring}</p>
      ) : (
        <ul className="divide-y">
          {rules.map((r) => {
            const c = r.categoryId ? catById.get(r.categoryId) : undefined;
            return (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <CategoryIcon icon={c?.icon} color={c?.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {r.counterparty || categoryLabel(c, locale, t.common.uncategorized)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {when(r)} ·{" "}
                    {r.active
                      ? `${t.budgets.next} ${formatDate(`${r.nextRunOn}T12:00:00Z`, "UTC", locale)}`
                      : t.budgets.paused}
                  </p>
                </div>
                <Money amount={r.amount} type={r.type} className="text-sm font-semibold" />
                <Switch
                  checked={r.active}
                  onCheckedChange={(v) =>
                    start(async () => {
                      const res = await toggleRecurringAction(r.id, v);
                      if (!res.ok) toast.error(res.error);
                    })
                  }
                  aria-label={t.budgets.paused}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.common.delete}
                  onClick={() =>
                    start(async () => {
                      const res = await deleteRecurringAction(r.id);
                      if (res.ok) toast.success(t.common.deleted);
                      else toast.error(res.error);
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Plus />
        {t.budgets.addRecurring}
      </Button>
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={t.budgets.addRecurring}>
        <RecurringForm categories={categories} onDone={() => setOpen(false)} />
      </ResponsiveDialog>
    </div>
  );
}

function RecurringForm({ categories, onDone }: { categories: Category[]; onDone: () => void }) {
  const { t } = useI18n();
  const { currency } = usePrefs();
  const [pending, start] = useTransition();
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [counterparty, setCounterparty] = useState("");
  const [frequency, setFrequency] = useState<"monthly" | "weekly">("monthly");
  const [dayOf, setDayOf] = useState("1");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await createRecurringAction({
            type,
            amount: Number(amount),
            categoryId,
            counterparty: counterparty || null,
            frequency,
            dayOf: Number(dayOf),
          });
          if (!res.ok) return void toast.error(res.error);
          toast.success(t.common.saved);
          onDone();
        });
      }}
    >
      <FieldGroup className="gap-4">
        <ToggleGroup
          type="single"
          variant="outline"
          value={type}
          onValueChange={(v) => {
            if (!v) return;
            setType(v as "income" | "expense");
            setCategoryId(null);
          }}
          className="w-full"
        >
          <ToggleGroupItem value="expense" className="flex-1">
            {t.common.expense}
          </ToggleGroupItem>
          <ToggleGroupItem value="income" className="flex-1">
            {t.common.income}
          </ToggleGroupItem>
        </ToggleGroup>
        <Field>
          <FieldLabel htmlFor="r-amount">
            {t.tx.amount} ({currency})
          </FieldLabel>
          <Input
            id="r-amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="r-cat">{t.tx.category}</FieldLabel>
          <CategorySelect id="r-cat" categories={categories} type={type} value={categoryId} onChange={setCategoryId} />
        </Field>
        <Field>
          <FieldLabel htmlFor="r-cp">{t.tx.counterparty}</FieldLabel>
          <Input id="r-cp" value={counterparty} maxLength={120} onChange={(e) => setCounterparty(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel>{t.budgets.frequency}</FieldLabel>
            <Select
              value={frequency}
              onValueChange={(v) => {
                setFrequency(v as "monthly" | "weekly");
                setDayOf(v === "monthly" ? "1" : "1");
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">{t.budgets.monthly}</SelectItem>
                <SelectItem value="weekly">{t.budgets.weekly}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>{frequency === "monthly" ? t.budgets.dayOfMonth : t.budgets.dayOfWeek}</FieldLabel>
            <Select value={dayOf} onValueChange={setDayOf}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {frequency === "monthly"
                  ? Array.from({ length: 31 }, (_, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>
                        {i + 1}
                      </SelectItem>
                    ))
                  : t.budgets.weekdays.map((d, i) => (
                      <SelectItem key={d} value={String(i)}>
                        {d}
                      </SelectItem>
                    ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onDone}>
            {t.common.cancel}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {t.common.create}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
