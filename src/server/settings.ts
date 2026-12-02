import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { userSettings } from "@/db/schema";

export type Settings = typeof userSettings.$inferSelect;

export async function getSettings(userId: string): Promise<Settings> {
  const row = await db.query.userSettings.findFirst({ where: eq(userSettings.userId, userId) });
  if (row) return row;
  const [created] = await db.insert(userSettings).values({ userId }).onConflictDoNothing().returning();
  return created ?? (await db.query.userSettings.findFirst({ where: eq(userSettings.userId, userId) }))!;
}

export const settingsInput = z.object({
  locale: z.enum(["en", "th"]).optional(),
  timezone: z.string().min(1).max(64).optional(),
  currency: z.string().length(3).optional(),
  aliases: z.array(z.string().trim().min(2).max(80)).max(20).optional(),
  digestEnabled: z.boolean().optional(),
  digestHour: z.number().int().min(0).max(23).optional(),
  digestSendEmpty: z.boolean().optional(),
  weeklyEnabled: z.boolean().optional(),
  monthlyEnabled: z.boolean().optional(),
  budgetAlerts: z.boolean().optional(),
});

export async function updateSettings(userId: string, input: z.input<typeof settingsInput>) {
  const data = settingsInput.parse(input);
  if (data.timezone) {
    // Throws RangeError on unknown zones.
    new Intl.DateTimeFormat("en", { timeZone: data.timezone });
  }
  await getSettings(userId);
  const [row] = await db.update(userSettings).set(data).where(eq(userSettings.userId, userId)).returning();
  return row;
}
