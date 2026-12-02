// Dev helper: delete the local test user (and its slip images). Usage: pnpm dev:cleanup [email]
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const email = process.argv[2] ?? "dev@example.com";
  const { db } = await import("@/db");
  const { user, slip } = await import("@/db/schema");
  const { eq } = await import("drizzle-orm");
  const { del } = await import("@vercel/blob");
  const [u] = await db.select().from(user).where(eq(user.email, email));
  if (!u) {
    console.log(`no user ${email}`);
    process.exit(0);
  }
  const slips = await db.select({ p: slip.blobPathname }).from(slip).where(eq(slip.userId, u.id));
  if (slips.length) await del(slips.map((s) => s.p));
  await db.delete(user).where(eq(user.id, u.id));
  console.log(`deleted ${email} (${slips.length} slip images)`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
