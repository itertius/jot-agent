import { BudgetEditor } from "@/components/budgets/budget-editor";
import { RecurringList } from "@/components/budgets/recurring-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDict } from "@/lib/locale";
import { requireUser } from "@/lib/session";
import { getBudgetStatus } from "@/server/budgets";
import { listCategories } from "@/server/categories";
import { listRecurring } from "@/server/recurring";
import { getSummary } from "@/server/summary";

export const metadata = { title: "Budgets" };

export default async function BudgetsPage() {
  const user = await requireUser();
  const [{ t }, categories, status, summary, rules] = await Promise.all([
    getDict(),
    listCategories(user.id),
    getBudgetStatus(user.id),
    getSummary(user.id, "month"),
    listRecurring(user.id),
  ]);
  const spentByCategory: Record<string, number> = {};
  for (const c of summary.byCategory) {
    if (c.type === "expense" && c.categoryId) spentByCategory[c.categoryId] = c.total;
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-3xl font-bold">{t.budgets.title}</h1>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="font-heading">
              {t.budgets.title} · {status.month}
            </CardTitle>
            <CardDescription>{t.budgets.subtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <BudgetEditor
              categories={categories}
              statuses={status.items}
              spentByCategory={spentByCategory}
              totalSpent={summary.totals.expense}
            />
          </CardContent>
        </Card>
        <Card className="h-fit lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-heading">{t.budgets.recurring}</CardTitle>
            <CardDescription>{t.budgets.recurringSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <RecurringList rules={rules} categories={categories} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
