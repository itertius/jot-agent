import "server-only";
import { and, desc, eq, gte, ilike, lt, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { category, transaction } from "@/db/schema";
import { periodRange } from "@/lib/dates";
import { listCategories, matchCategory, NotFoundError } from "./categories";
import { getSettings } from "./settings";

export type Transaction = typeof transaction.$inferSelect;
export type TransactionWithCategory = Transaction & {
  category: { id: string; name: string; nameTh: string | null; icon: string; color: string } | null;
};

const money = z.coerce
  .number()
  .positive()
  .max(1_000_000_000)
  .transform((n) => Math.round(n * 100) / 100);

export const transactionInput = z.object({
  type: z.enum(["income", "expense"]),
  amount: money,
  currency: z.string().length(3).optional(),
  occurredAt: z.coerce.date().optional(),
  /** Category id or (for agents) a category name. */
  categoryId: z.string().nullish(),
  category: z.string().nullish(),
  counterparty: z.string().trim().max(120).nullish(),
  note: z.string().trim().max(500).nullish(),
  source: z.enum(["manual", "slip", "agent", "recurring"]).optional(),
  slipId: z.string().nullish(),
  recurringRuleId: z.string().nullish(),
  needsReview: z.boolean().optional(),
});
export type TransactionInput = z.input<typeof transactionInput>;

async function resolveCategoryId(
  userId: string,
  type: "income" | "expense",
  categoryId?: string | null,
  categoryName?: string | null,
): Promise<string | null> {
  if (!categoryId && !categoryName) return null;
  const cats = await listCategories(userId, { includeArchived: Boolean(categoryId) });
  if (categoryId) {
    const c = cats.find((x) => x.id === categoryId);
    if (!c) throw new NotFoundError("category");
    return c.id;
  }
  return matchCategory(cats, categoryName, type)?.id ?? null;
}

export async function createTransaction(userId: string, input: TransactionInput) {
  const data = transactionInput.parse(input);
  const settings = await getSettings(userId);
  const categoryId = await resolveCategoryId(userId, data.type, data.categoryId, data.category);
  const [row] = await db
    .insert(transaction)
    .values({
      userId,
      type: data.type,
      amount: data.amount,
      currency: (data.currency ?? settings.currency).toUpperCase(),
      occurredAt: data.occurredAt ?? new Date(),
      categoryId,
      counterparty: data.counterparty ?? null,
      note: data.note ?? null,
      source: data.source ?? "manual",
      slipId: data.slipId ?? null,
      recurringRuleId: data.recurringRuleId ?? null,
      needsReview: data.needsReview ?? false,
    })
    .returning();
  return row;
}

export const transactionPatch = transactionInput.omit({ source: true, slipId: true, recurringRuleId: true }).partial();

export async function updateTransaction(userId: string, id: string, input: z.input<typeof transactionPatch>) {
  const data = transactionPatch.parse(input);
  const existing = await getTransaction(userId, id);
  const type = data.type ?? existing.type;
  const patch: Partial<typeof transaction.$inferInsert> = {
    type,
    amount: data.amount,
    currency: data.currency?.toUpperCase(),
    occurredAt: data.occurredAt,
    counterparty: data.counterparty,
    note: data.note,
    // Any human/agent edit counts as a review unless explicitly set.
    needsReview: data.needsReview ?? false,
  };
  if (data.categoryId !== undefined || data.category !== undefined) {
    patch.categoryId = await resolveCategoryId(userId, type, data.categoryId, data.category);
  }
  const [row] = await db
    .update(transaction)
    .set(patch)
    .where(and(eq(transaction.id, id), eq(transaction.userId, userId)))
    .returning();
  return row;
}

export async function deleteTransaction(userId: string, id: string) {
  const [row] = await db
    .delete(transaction)
    .where(and(eq(transaction.id, id), eq(transaction.userId, userId)))
    .returning({ id: transaction.id });
  if (!row) throw new NotFoundError("transaction");
  return row;
}

export async function getTransaction(userId: string, id: string): Promise<TransactionWithCategory> {
  const [row] = await baseQuery()
    .where(and(eq(transaction.id, id), eq(transaction.userId, userId)))
    .limit(1);
  if (!row) throw new NotFoundError("transaction");
  return flatten(row);
}

export const listInput = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  /** Shortcut: day|week|month|year containing `date` (default today) in user tz. */
  period: z.enum(["day", "week", "month", "year"]).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  type: z.enum(["income", "expense"]).optional(),
  categoryId: z.string().optional(),
  category: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  needsReview: z.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});
export type ListInput = z.input<typeof listInput>;

export async function listTransactions(userId: string, input: ListInput = {}) {
  const f = listInput.parse(input);
  const conds: (SQL | undefined)[] = [eq(transaction.userId, userId)];
  let { from, to } = f;
  if (f.period) {
    const { timezone } = await getSettings(userId);
    const r = periodRange(f.period, f.date ?? new Date(), timezone);
    from = r.from;
    to = r.to;
  }
  if (from) conds.push(gte(transaction.occurredAt, from));
  if (to) conds.push(lt(transaction.occurredAt, to));
  if (f.type) conds.push(eq(transaction.type, f.type));
  if (f.needsReview !== undefined) conds.push(eq(transaction.needsReview, f.needsReview));
  let categoryId = f.categoryId;
  if (!categoryId && f.category) {
    categoryId = matchCategory(await listCategories(userId), f.category, f.type)?.id ?? "__none__";
  }
  if (categoryId) conds.push(eq(transaction.categoryId, categoryId));
  if (f.q) {
    const like = `%${f.q.replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(or(ilike(transaction.counterparty, like), ilike(transaction.note, like)));
  }
  const rows = await baseQuery()
    .where(and(...conds))
    .orderBy(desc(transaction.occurredAt), desc(transaction.createdAt))
    .limit(f.limit)
    .offset(f.offset);
  return rows.map(flatten);
}

function baseQuery() {
  return db
    .select({
      tx: transaction,
      category: {
        id: category.id,
        name: category.name,
        nameTh: category.nameTh,
        icon: category.icon,
        color: category.color,
      },
    })
    .from(transaction)
    .leftJoin(category, eq(transaction.categoryId, category.id))
    .$dynamic();
}

function flatten(row: { tx: Transaction; category: TransactionWithCategory["category"] }): TransactionWithCategory {
  return { ...row.tx, category: row.category?.id ? row.category : null };
}
