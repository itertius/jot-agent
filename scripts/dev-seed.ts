// Dev helper: fill a local test account with ~5 months of fake transactions.
// Usage: pnpm dev:seed [email]   (never run against production)
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  if (process.env.VERCEL_ENV === "production") throw new Error("Refusing to run in production");
  const email = process.argv[2] ?? "dev@example.com";
  const { db } = await import("@/db");
  const { user } = await import("@/db/schema");
  const { eq } = await import("drizzle-orm");
  const { createTransaction } = await import("@/server/transactions");
  const { setBudget } = await import("@/server/budgets");
  const { createRecurring } = await import("@/server/recurring");
  const [u] = await db.select().from(user).where(eq(user.email, email));
  if (!u) throw new Error(`No user ${email}; run pnpm dev:user first`);

  let seed = 4;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = <T>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const expenses = [
    ["Food & Drink", ["7-Eleven", "Café Amazon", "Som Tam Nua", "Starbucks"], 45, 450],
    ["Transport", ["BTS", "Grab", "MRT"], 17, 320],
    ["Groceries", ["Tops", "Lotus's", "Big C"], 150, 1600],
    ["Shopping", ["Shopee", "Lazada", "Uniqlo"], 200, 2500],
    ["Entertainment", ["Major Cineplex", "Steam"], 160, 900],
    ["Bills & Utilities", ["AIS", "MEA"], 400, 1500],
  ] as const;

  let n = 0;
  const now = Date.now();
  for (let d = 0; d < 150; d++) {
    const day = new Date(now - d * 86_400_000);
    const count = Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) {
      const [category, names, lo, hi] = pick(expenses);
      const at = new Date(day);
      at.setUTCHours(Math.floor(rand() * 14), Math.floor(rand() * 60));
      await createTransaction(u.id, {
        type: "expense",
        amount: Math.round(lo + rand() * (hi - lo)),
        category,
        counterparty: pick(names),
        occurredAt: at,
        source: "manual",
        needsReview: rand() < 0.03,
      });
      n++;
    }
    if (day.getUTCDate() === 25) {
      await createTransaction(u.id, {
        type: "income",
        amount: 42000,
        category: "Salary",
        counterparty: "Acme Co.",
        occurredAt: day,
      });
      n++;
    }
    if (day.getUTCDate() === 10) {
      await createTransaction(u.id, {
        type: "income",
        amount: pick([3500, 6000, 8000]),
        category: "Freelance",
        counterparty: "Client",
        occurredAt: day,
      });
      n++;
    }
  }
  await setBudget(u.id, { amount: 25000 });
  await setBudget(u.id, { category: "Food & Drink", amount: 6000 });
  await setBudget(u.id, { category: "Shopping", amount: 3000 });
  await setBudget(u.id, { category: "Transport", amount: 2000 });
  await createRecurring(u.id, {
    type: "expense",
    amount: 199,
    category: "Subscriptions",
    counterparty: "Netflix",
    frequency: "monthly",
    dayOf: 15,
  });
  await createRecurring(u.id, {
    type: "expense",
    amount: 8500,
    category: "Housing",
    counterparty: "Condo rent",
    frequency: "monthly",
    dayOf: 1,
  });
  console.log(`seeded ${n} transactions`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
