// Dev helper: create a local test user and print an API key for it.
// Usage: pnpm dev:user [email]   (never run against production)
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  if (process.env.VERCEL_ENV === "production") throw new Error("Refusing to run in production");
  const email = process.argv[2] ?? "dev@example.com";
  const { db } = await import("@/db");
  const { user } = await import("@/db/schema");
  const { auth } = await import("@/lib/auth");
  const { eq } = await import("drizzle-orm");
  const { seedNewUser } = await import("@/server/onboarding");

  let [u] = await db.select().from(user).where(eq(user.email, email));
  if (!u) {
    [u] = await db
      .insert(user)
      .values({ id: crypto.randomUUID(), name: "Dev User", email, emailVerified: true })
      .returning();
    await seedNewUser(u.id);
  }
  const key = await auth.api.createApiKey({ body: { name: "dev", userId: u.id } });

  // Browser session for local UI testing: insert a session row and sign its token
  // the same way Better Auth does (HMAC-SHA256 with BETTER_AUTH_SECRET).
  const { session } = await import("@/db/schema");
  const { createHmac, randomBytes } = await import("node:crypto");
  const token = randomBytes(24).toString("base64url");
  await db.insert(session).values({
    id: crypto.randomUUID(),
    token,
    userId: u.id,
    expiresAt: new Date(Date.now() + 7 * 86_400_000),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const sig = createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
    .update(token)
    .digest("base64");
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${sig}`)}`;
  console.log(JSON.stringify({ userId: u.id, apiKey: key.key, cookie }));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
