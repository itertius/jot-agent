"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useI18n } from "@/components/i18n-provider";
import { useMoney } from "@/components/money";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

function useConfig(): ChartConfig {
  const { t } = useI18n();
  return {
    income: { label: t.common.income, color: "var(--income)" },
    expense: { label: t.common.expense, color: "var(--expense)" },
  };
}

function tickLabel(bucket: string, locale: "en" | "th") {
  if (bucket.length === 7) {
    return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-US", { month: "short" }).format(
      new Date(`${bucket}-01T00:00:00Z`),
    );
  }
  return String(Number(bucket.slice(8, 10)));
}

export function CashflowChart({ data }: { data: { bucket: string; income: number; expense: number }[] }) {
  const config = useConfig();
  const money = useMoney();
  const { locale } = useI18n();
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }} barGap={2}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="bucket"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={12}
          tickFormatter={(v: string) => tickLabel(v, locale)}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(v: number) => money(v, { compact: true })}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, p) => {
                const b = p?.[0]?.payload?.bucket as string | undefined;
                return b
                  ? new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
                      day: b.length === 10 ? "numeric" : undefined,
                      month: "short",
                      year: "numeric",
                    }).format(new Date(`${b.length === 7 ? `${b}-01` : b}T00:00:00Z`))
                  : "";
              }}
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as string]?.label}</span>
                  <span className="font-mono font-medium tabular-nums">{money(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} maxBarSize={18} />
        <Bar dataKey="expense" fill="var(--color-expense)" radius={[4, 4, 0, 0]} maxBarSize={18} />
      </BarChart>
    </ChartContainer>
  );
}

export function TrendChart({ data }: { data: { month: string; income: number; expense: number }[] }) {
  const config = useConfig();
  const money = useMoney();
  const { locale } = useI18n();
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full">
      <AreaChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="fillIncome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-income)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--color-income)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="fillExpense" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-expense)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--color-expense)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="month"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(v: string) => tickLabel(v, locale)}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(v: number) => money(v, { compact: true })}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as string]?.label}</span>
                  <span className="font-mono font-medium tabular-nums">{money(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <Area dataKey="income" type="monotone" stroke="var(--color-income)" strokeWidth={2} fill="url(#fillIncome)" />
        <Area
          dataKey="expense"
          type="monotone"
          stroke="var(--color-expense)"
          strokeWidth={2}
          fill="url(#fillExpense)"
        />
      </AreaChart>
    </ChartContainer>
  );
}
