import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * A short fingerprint of everything a user can see. It changes whenever a row is
 * added, edited or deleted (row count + latest updated_at per table), no matter
 * whether the change came from the web app, the REST API, MCP or a scheduled job.
 */
export async function getSyncStamp(userId: string): Promise<string> {
  const part = (table: string) =>
    sql`(select count(*)::text || '.' || coalesce(extract(epoch from max(updated_at))::text, '0') from ${sql.identifier(table)} where user_id = ${userId})`;
  const tables = ["transaction", "slip", "category", "budget", "recurring_rule", "user_settings"];
  const parts = tables.map(part);
  const result = await db.execute<{ stamp: string }>(sql`select concat_ws('|', ${sql.join(parts, sql`, `)}) as stamp`);
  return result.rows[0]?.stamp ?? "";
}
