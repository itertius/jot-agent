import "server-only";
import { and, count, desc, eq, gte, lt, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import { category, transaction } from "@/db/schema";
import { type Period, periodRange, previousAnchor } from "@/lib/dates";
import { getSettings } from "./settings";

export type Summary = Awaited<ReturnType<typeof getSummary>>;

export async function getSummary(userId: string, period: Period = "month", date?: string) {
  const settings = await getSettings(userId);
  const tz = settings.timezone;
  const range = periodRange(period, date ?? new Date(), tz);
  const prevFull = periodRange(period, previousAnchor(period, range.startLocal), tz);
  // For the period in progress, compare like-for-like (e.g. Dec 1-3 vs Nov 1-3).
  const now = Date.now();
  const elapsed = now > range.from.getTime() && now < range.to.getTime() ? now - range.from.getTime() : null;
  const prevRange =
    elapsed === null
      ? prevFull
      : { from: prevFull.from, to: new Date(Math.min(prevFull.to.getTime(), prevFull.from.getTime() + elapsed)) };

  const inRange = (r: { from: Date; to: Date }) =>
    and(eq(transaction.userId, userId), gte(transaction.occurredAt, r.from), lt(transaction.occurredAt, r.to));

  const totalsFor = async (r: { from: Date; to: Date }) => {
    const rows = await db
      .select({ type: transaction.type, total: sum(transaction.amount).mapWith(Number), n: count() })
      .from(transaction)
      .where(inRange(r))
      .groupBy(transaction.type);
    const income = rows.find((x) => x.type === "income");
    const expense = rows.find((x) => x.type === "expense");
    return {
      income: income?.total ?? 0,
      expense: expense?.total ?? 0,
      net: (income?.total ?? 0) - (expense?.total ?? 0),
      count: (income?.n ?? 0) + (expense?.n ?? 0),
    };
  };

  const localDay = sql<string>`to_char(${transaction.occurredAt} at time zone ${tz}, 'YYYY-MM-DD')`;
  const bucket =
    period === "year" ? sql<string>`to_char(${transaction.occurredAt} at time zone ${tz}, 'YYYY-MM')` : localDay;

  const [totals, previous, byCategory, series, topCounterparties, reviewCount] = await Promise.all([
    totalsFor(range),
    totalsFor(prevRange),
    db
      .select({
        categoryId: transaction.categoryId,
        name: category.name,
        nameTh: category.nameTh,
        color: category.color,
        icon: category.icon,
        type: transaction.type,
        total: sum(transaction.amount).mapWith(Number),
        n: count(),
      })
      .from(transaction)
      .leftJoin(category, eq(transaction.categoryId, category.id))
      .where(inRange(range))
      .groupBy(transaction.categoryId, category.name, category.nameTh, category.color, category.icon, transaction.type)
      .orderBy(desc(sum(transaction.amount))),
    db
      .select({
        bucket,
        type: transaction.type,
        total: sum(transaction.amount).mapWith(Number),
      })
      .from(transaction)
      .where(inRange(range))
      // Group by position: the tz parameter makes each bucket expression textually distinct.
      .groupBy(sql`1`, sql`2`)
      .orderBy(sql`1`),
    db
      .select({
        counterparty: transaction.counterparty,
        total: sum(transaction.amount).mapWith(Number),
        n: count(),
      })
      .from(transaction)
      .where(and(inRange(range), eq(transaction.type, "expense"), sql`${transaction.counterparty} is not null`))
      .groupBy(transaction.counterparty)
      .orderBy(desc(sum(transaction.amount)))
      .limit(5),
    db
      .select({ n: count() })
      .from(transaction)
      .where(and(eq(transaction.userId, userId), eq(transaction.needsReview, true)))
      .then((r) => r[0]?.n ?? 0),
  ]);

  // Dense series so charts have a bar for every day/month.
  const buckets: string[] = [];
  if (period === "year") {
    const y = range.startLocal.slice(0, 4);
    for (let m = 1; m <= 12; m++) buckets.push(`${y}-${String(m).padStart(2, "0")}`);
  } else {
    const d = new Date(`${range.startLocal}T00:00:00Z`);
    const end = new Date(`${range.endLocal}T00:00:00Z`);
    while (d <= end) {
      buckets.push(d.toISOString().slice(0, 10));
      d.setUTCDate(d.getUTCDate() + 1);
    }
  }
  const dense = buckets.map((b) => ({
    bucket: b,
    income: series.find((s) => s.bucket === b && s.type === "income")?.total ?? 0,
    expense: series.find((s) => s.bucket === b && s.type === "expense")?.total ?? 0,
  }));

  return {
    period,
    range: { from: range.from.toISOString(), to: range.to.toISOString(), start: range.startLocal, end: range.endLocal },
    currency: settings.currency,
    timezone: tz,
    totals: {
      ...totals,
      savingsRate: totals.income > 0 ? (totals.income - totals.expense) / totals.income : null,
    },
    previous,
    byCategory: byCategory.map((c) => ({
      ...c,
      name: c.name ?? "Uncategorized",
      color: c.color ?? "chart-5",
      icon: c.icon ?? "circle",
    })),
    series: dense,
    topCounterparties,
    reviewCount,
  };
}

/** Income/expense totals for the last `months` months, oldest first. */
export async function getMonthlyTrend(userId: string, months = 6) {
  const { timezone: tz } = await getSettings(userId);
  const current = periodRange("month", new Date(), tz);
  const start = new Date(`${current.startLocal}T00:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() - (months - 1));
  const from = periodRange("month", start.toISOString().slice(0, 10), tz).from;
  const bucket = sql<string>`to_char(${transaction.occurredAt} at time zone ${tz}, 'YYYY-MM')`;
  const rows = await db
    .select({ bucket, type: transaction.type, total: sum(transaction.amount).mapWith(Number) })
    .from(transaction)
    .where(
      and(eq(transaction.userId, userId), gte(transaction.occurredAt, from), lt(transaction.occurredAt, current.to)),
    )
    .groupBy(sql`1`, sql`2`);
  const out: { month: string; income: number; expense: number }[] = [];
  const d = new Date(start);
  for (let i = 0; i < months; i++) {
    const key = d.toISOString().slice(0, 7);
    out.push({
      month: key,
      income: rows.find((r) => r.bucket === key && r.type === "income")?.total ?? 0,
      expense: rows.find((r) => r.bucket === key && r.type === "expense")?.total ?? 0,
    });
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return out;
}
