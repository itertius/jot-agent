"use client";

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowUpDown, Check, ChevronLeft, ChevronRight, Download, Plus, ReceiptText, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { markReviewedAction } from "@/app/actions/app";
import { CategoryIcon } from "@/components/category-icon";
import { CategorySelect } from "@/components/category-select";
import { useI18n, usePrefs } from "@/components/i18n-provider";
import { Money } from "@/components/money";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { categoryLabel, formatDate } from "@/lib/format";
import type { Category } from "@/server/categories";
import type { TransactionWithCategory } from "@/server/transactions";
import { TransactionForm } from "./transaction-form";

export function TransactionsView({
  rows,
  categories,
  month,
  totals,
}: {
  rows: TransactionWithCategory[];
  categories: Category[];
  month: string | null;
  totals: { income: number; expense: number };
}) {
  const { locale, t } = useI18n();
  const { timezone } = usePrefs();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [q, setQ] = useState(params.get("q") ?? "");

  const editId = params.get("edit");
  const isNew = params.get("new") === "1";
  const editing = editId ? (rows.find((r) => r.id === editId) ?? null) : null;
  const dialogOpen = isNew || Boolean(editing);

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  // Debounce the search box into the URL.
  const currentQ = params.get("q") ?? "";
  const setParamRef = useRef(setParam);
  setParamRef.current = setParam;
  useEffect(() => {
    if (currentQ === q) return;
    const id = setTimeout(() => setParamRef.current({ q }), 350);
    return () => clearTimeout(id);
  }, [q, currentQ]);

  const shiftMonth = (delta: number) => {
    const base = month ?? new Date().toISOString().slice(0, 7);
    const d = new Date(`${base}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + delta);
    setParam({ m: d.toISOString().slice(0, 7) });
  };

  const columns = useMemo<ColumnDef<TransactionWithCategory>[]>(
    () => [
      {
        accessorKey: "occurredAt",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t.tx.date}
            <ArrowUpDown className="size-3.5" />
          </Button>
        ),
        sortingFn: "datetime",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm text-muted-foreground">
            {formatDate(row.original.occurredAt, timezone, locale, true)}
          </span>
        ),
      },
      {
        id: "desc",
        header: t.tx.counterparty,
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div className="flex min-w-0 items-center gap-3">
              <CategoryIcon icon={tx.category?.icon} color={tx.category?.color} />
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {tx.counterparty || categoryLabel(tx.category, locale, t.common.uncategorized)}
                </p>
                <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                  {categoryLabel(tx.category, locale, t.common.uncategorized)}
                  {tx.note && <span className="truncate">· {tx.note}</span>}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "source",
        header: t.tx.source,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" className="rounded-full">
              {t.tx.sources[row.original.source]}
            </Badge>
            {row.original.needsReview && (
              <Badge className="rounded-full bg-review/15 text-review">{t.common.needsReview}</Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "amount",
        header: ({ column }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="sm"
              className="-mr-2"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            >
              {t.tx.amount}
              <ArrowUpDown className="size-3.5" />
            </Button>
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-semibold">
            <Money amount={row.original.amount} currency={row.original.currency} type={row.original.type} />
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
              {tx.slipId && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild variant="ghost" size="icon-sm">
                      <a
                        href={`/api/slips/${tx.slipId}/image`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={t.tx.viewSlip}
                      >
                        <ReceiptText />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t.tx.viewSlip}</TooltipContent>
                </Tooltip>
              )}
              {tx.needsReview && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t.tx.markReviewed}
                      onClick={async () => {
                        const res = await markReviewedAction(tx.id);
                        if (!res.ok) toast.error(res.error);
                      }}
                    >
                      <Check />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t.tx.markReviewed}</TooltipContent>
                </Tooltip>
              )}
            </div>
          );
        },
      },
    ],
    [t, locale, timezone],
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25 } },
  });

  const monthLabel = month
    ? new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-US", { month: "long", year: "numeric" }).format(
        new Date(`${month}-01T00:00:00Z`),
      )
    : t.common.all;

  const exportHref = `/api/v1/transactions/export?${params.toString()}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold">{t.tx.title}</h1>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <a href={exportHref}>
              <Download />
              <span className="hidden sm:inline">{t.common.export}</span>
            </a>
          </Button>
          <Button onClick={() => setParam({ new: "1", edit: null })}>
            <Plus />
            {t.tx.add}
          </Button>
        </div>
      </div>

      <Card className="gap-0 py-0">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
              <ChevronLeft />
            </Button>
            <span className="min-w-36 text-center text-sm font-semibold">{monthLabel}</span>
            <Button variant="outline" size="icon-sm" onClick={() => shiftMonth(1)} aria-label="Next month">
              <ChevronRight />
            </Button>
          </div>
          <div className="relative min-w-48 flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.common.search} className="pl-9" />
          </div>
          <Select value={params.get("type") ?? "all"} onValueChange={(v) => setParam({ type: v === "all" ? null : v })}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.common.all}</SelectItem>
              <SelectItem value="expense">{t.common.expense}</SelectItem>
              <SelectItem value="income">{t.common.income}</SelectItem>
            </SelectContent>
          </Select>
          <div className="w-48">
            <CategorySelect
              categories={categories}
              value={params.get("cat")}
              onChange={(v) => setParam({ cat: v })}
              allowAll
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={params.get("review") === "1"}
              onCheckedChange={(v) => setParam({ review: v ? "1" : null })}
            />
            {t.tx.onlyReview}
          </label>
        </CardContent>
        <div className="flex gap-6 border-t px-4 py-3 text-sm">
          <span>
            {t.common.income}: <Money amount={totals.income} type="income" className="font-semibold" />
          </span>
          <span>
            {t.common.expense}: <Money amount={totals.expense} className="font-semibold" />
          </span>
        </div>
      </Card>

      <Card className="py-0">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead key={h.id} className={h.column.id === "source" ? "hidden md:table-cell" : undefined}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer"
                  onClick={() => setParam({ edit: row.original.id, new: null })}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        cell.column.id === "source"
                          ? "hidden md:table-cell"
                          : cell.column.id === "desc"
                            ? "max-w-[14rem] sm:max-w-sm"
                            : undefined
                      }
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                  {t.tx.empty}{" "}
                  <Link href="/slips" className="text-primary underline-offset-4 hover:underline">
                    {t.dashboard.uploadSlip}
                  </Link>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {table.getPageCount() > 1 && (
          <div className="flex items-center justify-end gap-2 border-t p-3 text-sm">
            <span className="text-muted-foreground">
              {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </Card>

      <ResponsiveDialog
        open={dialogOpen}
        onOpenChange={(o) => !o && setParam({ edit: null, new: null })}
        title={editing ? t.tx.editTitle : t.tx.add}
      >
        <TransactionForm
          key={editing?.id ?? "new"}
          categories={categories}
          initial={editing}
          onDone={() => setParam({ edit: null, new: null })}
        />
      </ResponsiveDialog>
    </div>
  );
}
