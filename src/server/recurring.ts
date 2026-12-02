import "server-only";
import { fromZonedTime } from "date-fns-tz";
import { and, asc, eq, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { recurringRule } from "@/db/schema";
import { formatYmd, localDate } from "@/lib/dates";
import { dayAfter, nextOccurrence } from "@/lib/recurrence";
import { listCategories, matchCategory, NotFoundError } from "./categories";
import { getSettings } from "./settings";
import { createTransaction } from "./transactions";

export type RecurringRule = typeof recurringRule.$inferSelect;

export const recurringInput = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce.number().positive().max(1_000_000_000),
  categoryId: z.string().nullish(),
  category: z.string().nullish(),
  counterparty: z.string().trim().max(120).nullish(),
  note: z.string().trim().max(500).nullish(),
  frequency: z.enum(["weekly", "monthly"]),
  /** monthly: 1-31, weekly: 0 (Sun) - 6 (Sat) */
  dayOf: z.coerce.number().int().min(0).max(31),
  /** First run date yyyy-MM-dd; defaults to the next matching day. */
  startOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export async function listRecurring(userId: string) {
  return db.select().from(recurringRule).where(eq(recurringRule.userId, userId)).orderBy(asc(recurringRule.nextRunOn));
}

export async function createRecurring(userId: string, input: z.input<typeof recurringInput>) {
  const data = recurringInput.parse(input);
  if (data.frequency === "weekly" && data.dayOf > 6) throw new Error("weekly dayOf must be 0-6");
  if (data.frequency === "monthly" && data.dayOf < 1) throw new Error("monthly dayOf must be 1-31");
  const { timezone } = await getSettings(userId);
  let categoryId: string | null = null;
  if (data.categoryId || data.category) {
    const cats = await listCategories(userId);
    const c = data.categoryId
      ? cats.find((x) => x.id === data.categoryId)
      : matchCategory(cats, data.category, data.type);
    if (data.categoryId && !c) throw new NotFoundError("category");
    categoryId = c?.id ?? null;
  }
  const start = data.startOn ?? localDate(new Date(), timezone);
  const [row] = await db
    .insert(recurringRule)
    .values({
      userId,
      type: data.type,
      amount: data.amount,
      categoryId,
      counterparty: data.counterparty ?? null,
      note: data.note ?? null,
      frequency: data.frequency,
      dayOf: data.dayOf,
      nextRunOn: nextOccurrence(data.frequency, data.dayOf, start),
    })
    .returning();
  return row;
}

export async function setRecurringActive(userId: string, id: string, active: boolean) {
  const [row] = await db
    .update(recurringRule)
    .set({ active })
    .where(and(eq(recurringRule.id, id), eq(recurringRule.userId, userId)))
    .returning();
  if (!row) throw new NotFoundError("recurring rule");
  return row;
}

export async function deleteRecurring(userId: string, id: string) {
  const [row] = await db
    .delete(recurringRule)
    .where(and(eq(recurringRule.id, id), eq(recurringRule.userId, userId)))
    .returning({ id: recurringRule.id });
  if (!row) throw new NotFoundError("recurring rule");
}

/**
 * Materialize due recurring rules (all users). Uses UTC "today + 1" as the
 * upper bound and checks each user's local date, so it is safe to call hourly.
 */
export async function runDueRecurring(now = new Date()) {
  const horizon = formatYmd(new Date(now.getTime() + 36 * 3600_000));
  const due = await db
    .select()
    .from(recurringRule)
    .where(and(eq(recurringRule.active, true), lte(recurringRule.nextRunOn, horizon)));
  let created = 0;
  for (const rule of due) {
    const { timezone } = await getSettings(rule.userId);
    const today = localDate(now, timezone);
    let next = rule.nextRunOn;
    while (next <= today) {
      // Claim this occurrence first (optimistic lock) so parallel runs can't double-create.
      const following = nextOccurrence(rule.frequency, rule.dayOf, dayAfter(next));
      const claimed = await db
        .update(recurringRule)
        .set({ nextRunOn: following })
        .where(and(eq(recurringRule.id, rule.id), eq(recurringRule.nextRunOn, next)))
        .returning({ id: recurringRule.id });
      if (claimed.length === 0) break;
      await createTransaction(rule.userId, {
        type: rule.type,
        amount: rule.amount,
        categoryId: rule.categoryId,
        counterparty: rule.counterparty,
        note: rule.note,
        occurredAt: fromZonedTime(`${next}T09:00:00`, timezone),
        source: "recurring",
        recurringRuleId: rule.id,
      });
      created++;
      next = following;
    }
  }
  return { created };
}
