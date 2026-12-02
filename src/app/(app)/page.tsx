import { AlertCircle, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { CashflowChart, TrendChart } from "@/components/dashboard/charts";
import { PeriodTabs } from "@/components/dashboard/period-tabs";
import { StatCard } from "@/components/dashboard/stat-card";
import { BudgetBars, CategoryBreakdown, RecentList, TopPayees } from "@/components/dashboard/widgets";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { Period } from "@/lib/dates";
import { formatDate, formatPct } from "@/lib/format";
import { getDict } from "@/lib/locale";
import { requireUser } from "@/lib/session";
import { getBudgetStatus } from "@/server/budgets";
import { getMonthlyTrend, getSummary } from "@/server/summary";
import { listTransactions } from "@/server/transactions";

export const metadata = { title: "Dashboard" };

const PERIODS: Period[] = ["week", "month", "year"];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const user = await requireUser();
  const { period: p } = await searchParams;
  const period: Period = PERIODS.includes(p as Period) ? (p as Period) : "month";
  const { locale, t } = await getDict();

  const [summary, trend, budgets, recent] = await Promise.all([
    getSummary(user.id, period),
    getMonthlyTrend(user.id, 6),
    getBudgetStatus(user.id),
    listTransactions(user.id, { limit: 8 }),
  ]);
  const { totals, previous } = summary;
  const firstName = user.name.split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {formatDate(summary.range.from, summary.timezone, locale)} –{" "}
            {formatDate(new Date(`${summary.range.end}T12:00:00Z`), "UTC", locale)}
          </p>
          <h1 className="font-heading text-3xl font-bold">
            {locale === "th" ? `สวัสดี ${firstName}` : `Hi, ${firstName}`}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PeriodTabs value={period} />
          <Button asChild variant="outline">
            <Link href="/transactions?new=1">
              <Plus />
              {t.dashboard.addTx}
            </Link>
          </Button>
          <Button asChild>
            <Link href="/slips">
              <Upload />
              {t.dashboard.uploadSlip}
            </Link>
          </Button>
        </div>
      </div>

      {summary.reviewCount > 0 && (
        <Link
          href="/transactions?review=1"
          className="flex items-center gap-3 rounded-2xl border border-review/40 bg-review/10 px-4 py-3 text-sm transition-colors hover:bg-review/15"
        >
          <AlertCircle className="size-4 text-review" />
          <span className="flex-1">{t.dashboard.review(summary.reviewCount)}</span>
          <span className="font-semibold text-review">{t.dashboard.reviewCta} →</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={t.common.income} amount={totals.income} prev={previous.income} tone="income" />
        <StatCard label={t.common.expense} amount={totals.expense} prev={previous.expense} tone="expense" invert />
        <StatCard label={t.common.net} amount={totals.net} prev={previous.net} tone="net" />
        <Card className="gap-2">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">{t.dashboard.savingsRate}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-heading text-2xl font-bold tabular-nums">{formatPct(totals.savingsRate, locale)}</p>
          </CardContent>
        </Card>
      </div>

      {totals.count === 0 && recent.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Upload />
            </EmptyMedia>
            <EmptyTitle>{t.dashboard.empty}</EmptyTitle>
            <EmptyDescription>{t.slips.dropHint}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/slips">{t.dashboard.uploadSlip}</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="font-heading">{t.dashboard.cashflow}</CardTitle>
              </CardHeader>
              <CardContent>
                <CashflowChart data={summary.series} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="font-heading">{t.dashboard.byCategory}</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryBreakdown items={summary.byCategory} />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="font-heading">{t.dashboard.recent}</CardTitle>
                <CardAction>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/transactions">{t.nav.transactions} →</Link>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <RecentList items={recent} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="font-heading">{t.dashboard.budgets}</CardTitle>
                <CardAction>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/budgets">{t.nav.budgets} →</Link>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                {budgets.items.length ? (
                  <BudgetBars items={budgets.items.slice(0, 5)} />
                ) : (
                  <div className="space-y-3 py-6 text-center">
                    <p className="text-sm text-muted-foreground">{t.dashboard.noBudgets}</p>
                    <Button asChild variant="outline" size="sm">
                      <Link href="/budgets">{t.dashboard.setBudgets}</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="font-heading">{t.dashboard.trend}</CardTitle>
              </CardHeader>
              <CardContent>
                <TrendChart data={trend} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="font-heading">{t.dashboard.topPayees}</CardTitle>
              </CardHeader>
              <CardContent>
                <TopPayees items={summary.topCounterparties} />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
