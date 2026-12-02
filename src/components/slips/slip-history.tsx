"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteSlipAction } from "@/app/actions/app";
import { useI18n, usePrefs } from "@/components/i18n-provider";
import { Money } from "@/components/money";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { formatDate, formatPct } from "@/lib/format";
import { THAI_BANKS } from "@/lib/slips/qr-payload";
import { cn } from "@/lib/utils";
import type { Slip } from "@/server/slips";

type Extracted = {
  amount?: number | null;
  currency?: string | null;
  fromName?: string | null;
  fromBank?: string | null;
  toName?: string | null;
  toBank?: string | null;
  refNo?: string | null;
  suggestedType?: "income" | "expense" | null;
};

const STATUS_STYLE: Record<Slip["status"], string> = {
  processing: "bg-muted text-muted-foreground",
  done: "bg-income/15 text-income",
  failed: "bg-destructive/15 text-destructive",
  duplicate: "bg-chart-2/20 text-chart-2",
};

export function SlipHistory({ slips }: { slips: Slip[] }) {
  const { locale, t } = useI18n();
  const { timezone } = usePrefs();
  if (!slips.length) return <p className="py-10 text-center text-sm text-muted-foreground">{t.slips.empty}</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {slips.map((s) => {
        const x = (s.extracted ?? {}) as Extracted;
        return (
          <Card
            key={s.id}
            className="group gap-0 overflow-hidden py-0 transition-all duration-300 ease-orbit hover:-translate-y-0.5 hover:border-primary/60"
          >
            <a
              href={`/api/slips/${s.id}/image`}
              target="_blank"
              rel="noreferrer"
              className="block aspect-[4/3] overflow-hidden bg-muted"
            >
              {/* biome-ignore lint/performance/noImgElement: private authenticated image route */}
              <img
                src={`/api/slips/${s.id}/image`}
                alt=""
                loading="lazy"
                className="size-full object-cover object-top transition-transform duration-500 ease-orbit group-hover:scale-[1.03]"
              />
            </a>
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <Badge className={cn("rounded-full", STATUS_STYLE[s.status])}>{t.slips.status[s.status]}</Badge>
                <span className="text-xs text-muted-foreground">{formatDate(s.createdAt, timezone, locale, true)}</span>
              </div>
              {typeof x.amount === "number" && (
                <p className="font-heading text-xl font-bold">
                  <Money amount={x.amount} currency={x.currency ?? undefined} />
                </p>
              )}
              <dl className="space-y-0.5 text-xs text-muted-foreground">
                {x.fromName && (
                  <div className="truncate">
                    <dt className="inline">{t.slips.from}: </dt>
                    <dd className="inline text-foreground">{x.fromName}</dd>
                    {x.fromBank && <span> · {x.fromBank}</span>}
                  </div>
                )}
                {x.toName && (
                  <div className="truncate">
                    <dt className="inline">{t.slips.to}: </dt>
                    <dd className="inline text-foreground">{x.toName}</dd>
                    {x.toBank && <span> · {x.toBank}</span>}
                  </div>
                )}
                {(x.refNo || s.bankCode) && (
                  <div className="truncate">
                    <dt className="inline">{t.slips.ref}: </dt>
                    <dd className="inline font-mono">{x.refNo ?? "—"}</dd>
                    {s.bankCode && <span> · {THAI_BANKS[s.bankCode] ?? s.bankCode}</span>}
                  </div>
                )}
                {s.confidence !== null && (
                  <div>
                    {t.slips.confidence}: {formatPct(s.confidence, locale)}
                  </div>
                )}
                {s.error && <div className="text-destructive">{s.error}</div>}
              </dl>
              <div className="flex items-center justify-between pt-1">
                {s.transactionId ? (
                  <Button asChild variant="link" size="sm" className="h-auto px-0">
                    <Link href={`/transactions?edit=${s.transactionId}`}>{t.common.edit} →</Link>
                  </Button>
                ) : (
                  <span />
                )}
                <DeleteSlip slip={s} />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function DeleteSlip({ slip }: { slip: Slip }) {
  const { t } = useI18n();
  const [withTx, setWithTx] = useState(slip.status === "done");
  const [pending, start] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t.slips.deleteSlip} disabled={pending}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.slips.deleteSlip}?</AlertDialogTitle>
        </AlertDialogHeader>
        {slip.status === "done" && slip.transactionId && (
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={withTx} onCheckedChange={setWithTx} />
            {t.slips.deleteWithTx}
          </label>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              start(async () => {
                const res = await deleteSlipAction(slip.id, withTx);
                if (res.ok) toast.success(t.common.deleted);
                else toast.error(res.error);
              })
            }
          >
            {t.common.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
