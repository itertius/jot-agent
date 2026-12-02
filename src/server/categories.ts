import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { category } from "@/db/schema";

export type Category = typeof category.$inferSelect;

export async function listCategories(userId: string, opts: { includeArchived?: boolean } = {}) {
  return db
    .select()
    .from(category)
    .where(and(eq(category.userId, userId), opts.includeArchived ? undefined : eq(category.archived, false)))
    .orderBy(asc(category.type), asc(category.name));
}

export const categoryInput = z.object({
  name: z.string().trim().min(1).max(40),
  nameTh: z.string().trim().max(40).nullish(),
  type: z.enum(["income", "expense"]),
  icon: z.string().max(40).optional(),
  color: z.string().max(20).optional(),
});

export async function createCategory(userId: string, input: z.input<typeof categoryInput>) {
  const data = categoryInput.parse(input);
  const [existing] = await db
    .select()
    .from(category)
    .where(
      and(
        eq(category.userId, userId),
        eq(category.type, data.type),
        sql`lower(${category.name}) = lower(${data.name})`,
      ),
    );
  if (existing) {
    if (!existing.archived) return existing;
    const [row] = await db.update(category).set({ archived: false }).where(eq(category.id, existing.id)).returning();
    return row;
  }
  const [row] = await db
    .insert(category)
    .values({ ...data, userId })
    .returning();
  return row;
}

export async function updateCategory(
  userId: string,
  id: string,
  input: Partial<z.input<typeof categoryInput>> & { archived?: boolean },
) {
  const data = categoryInput.partial().extend({ archived: z.boolean().optional() }).parse(input);
  const [row] = await db
    .update(category)
    .set(data)
    .where(and(eq(category.id, id), eq(category.userId, userId)))
    .returning();
  if (!row) throw new NotFoundError("category");
  return row;
}

export { matchCategory } from "./category-match";

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}
