import "server-only";
import { db } from "@/db";
import { category, userSettings } from "@/db/schema";
import { DEFAULT_CATEGORIES } from "./defaults";

export async function seedNewUser(userId: string) {
  await db.insert(userSettings).values({ userId }).onConflictDoNothing();
  await db
    .insert(category)
    .values(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId })))
    .onConflictDoNothing();
}
