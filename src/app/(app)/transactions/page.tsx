import { TransactionsView } from "@/components/transactions/transactions-view";
import { localDate } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { listCategories } from "@/server/categories";
import { getSettings } from "@/server/settings";
import { getTransaction, listTransactions } from "@/server/transactions";

export const metadata = { title: "Transactions" };

type SP = Promise<{ m?: string; q?: string; type?: string; cat?: string; review?: string; edit?: string }>;

export default async function TransactionsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const settings = await getSettings(user.id);
  const review = sp.review === "1";
  // Review mode shows every pending item regardless of month.
  const month = review
    ? null
    : /^\d{4}-\d{2}$/.test(sp.m ?? "")
      ? sp.m!
      : localDate(new Date(), settings.timezone).slice(0, 7);

  const [rows, categories] = await Promise.all([
    listTransactions(user.id, {
      ...(month ? { period: "month" as const, date: `${month}-01` } : {}),
      q: sp.q || undefined,
      type: sp.type === "income" || sp.type === "expense" ? sp.type : undefined,
      categoryId: sp.cat || undefined,
      needsReview: review ? true : undefined,
      limit: 1000,
    }),
    listCategories(user.id),
  ]);

  // Deep link to a transaction outside the current filter (e.g. from dashboard).
  if (sp.edit && !rows.some((r) => r.id === sp.edit)) {
    const extra = await getTransaction(user.id, sp.edit).catch(() => null);
    if (extra) rows.unshift(extra);
  }

  const totals = rows.reduce(
    (a, r) => {
      a[r.type] += r.amount;
      return a;
    },
    { income: 0, expense: 0 },
  );

  return <TransactionsView rows={rows} categories={categories} month={month} totals={totals} />;
}
