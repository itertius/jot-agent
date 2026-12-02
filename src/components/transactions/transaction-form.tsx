"use client";

import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { Loader2, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteTransactionAction, saveTransactionAction } from "@/app/actions/app";
import { CategorySelect } from "@/components/category-select";
import { useI18n, usePrefs } from "@/components/i18n-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Category } from "@/server/categories";
import type { TransactionWithCategory } from "@/server/transactions";

export function TransactionForm({
  categories,
  initial,
  onDone,
}: {
  categories: Category[];
  initial?: TransactionWithCategory | null;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const { timezone, currency } = usePrefs();
  const [pending, start] = useTransition();
  const [type, setType] = useState<"income" | "expense">(initial?.type ?? "expense");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [when, setWhen] = useState(
    formatInTimeZone(initial ? new Date(initial.occurredAt) : new Date(), timezone, "yyyy-MM-dd'T'HH:mm"),
  );
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [counterparty, setCounterparty] = useState(initial?.counterparty ?? "");
  const [note, setNote] = useState(initial?.note ?? "");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveTransactionAction(initial?.id ?? null, {
        type,
        amount: Number(amount),
        occurredAt: fromZonedTime(when, timezone).toISOString(),
        categoryId,
        counterparty: counterparty || null,
        note: note || null,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(t.common.saved);
      onDone();
    });
  };

  const remove = () =>
    start(async () => {
      if (!initial) return;
      const res = await deleteTransactionAction(initial.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(t.common.deleted);
      onDone();
    });

  return (
    <form onSubmit={submit}>
      <FieldGroup className="gap-4">
        <ToggleGroup
          type="single"
          variant="outline"
          value={type}
          onValueChange={(v) => {
            if (!v) return;
            setType(v as "income" | "expense");
            const c = categories.find((x) => x.id === categoryId);
            if (c && c.type !== v) setCategoryId(null);
          }}
          className="w-full"
        >
          <ToggleGroupItem value="expense" className="flex-1 data-[state=on]:text-expense">
            {t.common.expense}
          </ToggleGroupItem>
          <ToggleGroupItem value="income" className="flex-1 data-[state=on]:text-income">
            {t.common.income}
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="tx-amount">
              {t.tx.amount} ({initial?.currency ?? currency})
            </FieldLabel>
            <Input
              id="tx-amount"
              inputMode="decimal"
              type="number"
              step="0.01"
              min="0.01"
              required
              autoFocus={!initial}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="font-heading text-lg tabular-nums"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="tx-when">{t.tx.date}</FieldLabel>
            <Input id="tx-when" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="tx-cat">{t.tx.category}</FieldLabel>
          <CategorySelect id="tx-cat" categories={categories} type={type} value={categoryId} onChange={setCategoryId} />
        </Field>
        <Field>
          <FieldLabel htmlFor="tx-cp">{t.tx.counterparty}</FieldLabel>
          <Input id="tx-cp" maxLength={120} value={counterparty} onChange={(e) => setCounterparty(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="tx-note">{t.tx.note}</FieldLabel>
          <Textarea id="tx-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex items-center gap-2 pt-2">
          {initial && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="destructive" size="icon" disabled={pending} aria-label={t.common.delete}>
                  <Trash2 />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t.tx.deleteConfirm}</AlertDialogTitle>
                  <AlertDialogDescription>{t.tx.deleteHint}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={remove}>
                    {t.common.delete}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Button type="button" variant="ghost" className="ml-auto" onClick={onDone}>
            {t.common.cancel}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {t.common.save}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
