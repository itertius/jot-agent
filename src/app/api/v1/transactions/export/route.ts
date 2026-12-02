import { formatInTimeZone } from "date-fns-tz";
import { apiRoute, searchObject } from "@/lib/api-route";
import { getSettings } from "@/server/settings";
import { listTransactions } from "@/server/transactions";

function csvCell(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote, and neutralize spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** CSV export. Accepts the same filters as the transactions page (m=YYYY-MM, q, type, cat, review). */
export const GET = apiRoute(async (req, userId) => {
  const q = searchObject(req);
  const { timezone } = await getSettings(userId);
  const month = /^\d{4}-\d{2}$/.test(q.m ?? "") ? q.m : undefined;
  const rows = await listTransactions(userId, {
    ...(month ? { period: "month" as const, date: `${month}-01` } : {}),
    q: q.q || undefined,
    type: q.type === "income" || q.type === "expense" ? q.type : undefined,
    categoryId: q.cat || undefined,
    needsReview: q.review === "1" ? true : undefined,
    limit: 1000,
  });
  const header = [
    "date",
    "type",
    "amount",
    "currency",
    "category",
    "counterparty",
    "note",
    "source",
    "needs_review",
    "id",
  ];
  const lines = rows.map((r) =>
    [
      formatInTimeZone(new Date(r.occurredAt), timezone, "yyyy-MM-dd HH:mm"),
      r.type,
      r.amount.toFixed(2),
      r.currency,
      r.category?.name ?? "",
      r.counterparty,
      r.note,
      r.source,
      r.needsReview,
      r.id,
    ]
      .map(csvCell)
      .join(","),
  );
  const body = `﻿${[header.join(","), ...lines].join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jot-${month ?? "transactions"}.csv"`,
    },
  });
});
