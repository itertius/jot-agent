import "server-only";
import { and, eq, gte, isNull, lt, sum } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { budget, category, transaction } from "@/db/schema";
import { periodRange } from "@/lib/dates";
import { listCategories, matchCategory, NotFoundError } from "./categories";
import { getSettings } from "./settings";

export type BudgetStatus = {
  id: string;
  categoryId: string | null;
  name: string;
  nameTh: string | null;
  color: string;
  amount: number;
  spent: number;
  remaining: number;
  ratio: number;
};

export async function getBudgetStatus(userId: string, date?: string) {
  const { timezone } = await getSettings(userId);
  const range = periodRange("month", date ?? new Date(), timezone);
  const budgets = await db
    .select({
      id: budget.id,
      categoryId: budget.categoryId,
      amount: budget.amount,
      name: category.name,
      nameTh: category.nameTh,
      color: category.color,
    })
    .from(budget)
    .leftJoin(category, eq(budget.categoryId, category.id))
    .where(eq(budget.userId, userId));

  const spentRows = await db
    .select({ categoryId: transaction.categoryId, total: sum(transaction.amount).mapWith(Number) })
    .from(transaction)
    .where(
      and(
        eq(transaction.userId, userId),
        eq(transaction.type, "expense"),
        gte(transaction.occurredAt, range.from),
        lt(transaction.occurredAt, range.to),
      ),
    )
    .groupBy(transaction.categoryId);
  const totalSpent = spentRows.reduce((a, r) => a + (r.total ?? 0), 0);

  const daysInMonth = Number(range.endLocal.slice(8, 10));
  const items: BudgetStatus[] = budgets
    .map((b) => {
      const spent = b.categoryId ? (spentRows.find((r) => r.categoryId === b.categoryId)?.total ?? 0) : totalSpent;
      return {
        id: b.id,
        categoryId: b.categoryId,
        name: b.categoryId ? (b.name ?? "?") : "Total",
        nameTh: b.categoryId ? b.nameTh : "รวมทั้งหมด",
        color: b.color ?? "chart-1",
        amount: b.amount,
        spent,
        remaining: b.amount - spent,
        ratio: b.amount > 0 ? spent / b.amount : 0,
      };
    })
    .sort((a, b) => (a.categoryId === null ? -1 : b.categoryId === null ? 1 : b.ratio - a.ratio));

  return { month: range.startLocal.slice(0, 7), daysInMonth, items };
}

export const budgetInput = z.object({
  categoryId: z.string().nullish(),
  category: z.string().nullish(),
  amount: z.coerce.number().min(0).max(1_000_000_000),
});

/** Set (upsert) a monthly budget. amount 0 removes it. No category = total budget. */
export async function setBudget(userId: string, input: z.input<typeof budgetInput>) {
  const data = budgetInput.parse(input);
  let categoryId: string | null = null;
  if (data.categoryId || data.category) {
    const cats = await listCategories(userId);
    const c = data.categoryId
      ? cats.find((x) => x.id === data.categoryId)
      : matchCategory(cats, data.category, "expense");
    if (!c) throw new NotFoundError("category");
    categoryId = c.id;
  }
  const where = and(
    eq(budget.userId, userId),
    categoryId ? eq(budget.categoryId, categoryId) : isNull(budget.categoryId),
  );
  if (data.amount === 0) {
    await db.delete(budget).where(where);
    return null;
  }
  const [existing] = await db.select().from(budget).where(where);
  if (existing) {
    const [row] = await db.update(budget).set({ amount: data.amount }).where(eq(budget.id, existing.id)).returning();
    return row;
  }
  const [row] = await db.insert(budget).values({ userId, categoryId, amount: data.amount }).returning();
  return row;
}
