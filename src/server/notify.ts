import "server-only";
import { render } from "@react-email/render";
import { metric } from "@vercel/functions";
import { formatInTimeZone } from "date-fns-tz";
import { and, eq } from "drizzle-orm";
import { Resend } from "resend";
import { db } from "@/db";
import { notificationLog, user, userSettings } from "@/db/schema";
import { ReportEmail, type ReportEmailProps } from "@/emails/report";
import { appUrl } from "@/lib/config";
import { isoWeekKey, localDate, localHour, previousAnchor } from "@/lib/dates";
import { categoryLabel, formatMoney, formatPct, pctChange } from "@/lib/format";
import { DICTS, type Locale } from "@/lib/i18n";
import { getBudgetStatus } from "./budgets";
import { getSettings, type Settings } from "./settings";
import { getSummary } from "./summary";
import { listTransactions } from "./transactions";

let resend: Resend | null = null;
function client() {
  if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
  resend ??= new Resend(process.env.RESEND_API_KEY);
  return resend;
}

function fromAddress() {
  if (process.env.EMAIL_FROM) return process.env.EMAIL_FROM;
  const domain = process.env.RESEND_EMAIL_DOMAIN;
  if (!domain) throw new Error("Set EMAIL_FROM or RESEND_EMAIL_DOMAIN");
  return `jot <reports@${domain}>`;
}

async function send(to: string, subject: string, props: ReportEmailProps) {
  const html = await render(ReportEmail(props));
  const text = await render(ReportEmail(props), { plainText: true });
  const { error } = await client().emails.send({ from: fromAddress(), to, subject, html, text });
  if (error) throw new Error(`${error.name}: ${error.message}`);
}

type Kind = "daily" | "weekly" | "monthly";

const TITLES: Record<Locale, Record<Kind | "test", string>> = {
  en: { daily: "Daily summary", weekly: "Weekly report", monthly: "Monthly report", test: "Test email" },
  th: { daily: "สรุปรายวัน", weekly: "รายงานรายสัปดาห์", monthly: "รายงานรายเดือน", test: "อีเมลทดสอบ" },
};

/** Build the report email for a period (anchor = local yyyy-MM-dd inside the period). */
export async function buildReport(
  userId: string,
  settings: Settings,
  kind: Kind | "test",
  anchor: string,
): Promise<{ props: ReportEmailProps; subject: string; empty: boolean }> {
  const locale: Locale = settings.locale === "th" ? "th" : "en";
  const t = DICTS[locale];
  const period = kind === "weekly" ? "week" : kind === "monthly" ? "month" : "day";
  const money = (n: number) => formatMoney(n, settings.currency, locale);
  const [summary, budgets, txs] = await Promise.all([
    getSummary(userId, period, anchor),
    getBudgetStatus(userId, anchor),
    kind === "daily" || kind === "test"
      ? listTransactions(userId, { period: "day", date: anchor, limit: 15 })
      : Promise.resolve([]),
  ]);
  const { totals, previous } = summary;
  const dateFmt = new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
    timeZone: "UTC",
    weekday: period === "day" ? "long" : undefined,
    day: period === "month" ? undefined : "numeric",
    month: "long",
    year: period === "day" ? undefined : "numeric",
  });
  const startLabel = dateFmt.format(new Date(`${summary.range.start}T12:00:00Z`));
  const title =
    period === "week" ? `${startLabel} – ${dateFmt.format(new Date(`${summary.range.end}T12:00:00Z`))}` : startLabel;

  let compare: string | null = null;
  if (period !== "day") {
    const ch = pctChange(totals.expense, previous.expense);
    if (ch !== null) {
      compare =
        locale === "th"
          ? `รายจ่าย${ch >= 0 ? "เพิ่มขึ้น" : "ลดลง"} ${formatPct(Math.abs(ch), locale)} จากช่วงก่อน`
          : `Spending ${ch >= 0 ? "up" : "down"} ${formatPct(Math.abs(ch), locale)} vs the previous ${period}`;
    }
  } else {
    const totalBudget = budgets.items.find((b) => b.categoryId === null);
    if (totalBudget) {
      compare =
        locale === "th"
          ? `เดือนนี้ใช้ไป ${money(totalBudget.spent)} จากงบ ${money(totalBudget.amount)}`
          : `Month so far: ${money(totalBudget.spent)} spent of ${money(totalBudget.amount)} budget`;
    }
  }

  const expenses = summary.byCategory.filter((c) => c.type === "expense");
  const timeFmt = (d: Date) => formatInTimeZone(d, settings.timezone, period === "day" ? "HH:mm" : "d MMM");

  const props: ReportEmailProps = {
    kind,
    locale,
    title,
    subtitle: TITLES[locale][kind],
    preview:
      locale === "th"
        ? `รายจ่าย ${money(totals.expense)} · รายรับ ${money(totals.income)}`
        : `Spent ${money(totals.expense)} · earned ${money(totals.income)}`,
    totals: {
      income: money(totals.income),
      expense: money(totals.expense),
      net: money(totals.net),
      netNegative: totals.net < 0,
    },
    compare,
    categories: expenses.slice(0, 6).map((c) => ({
      name: c.categoryId ? categoryLabel(c, locale, c.name) : t.common.uncategorized,
      amount: money(c.total),
      pct: totals.expense ? c.total / totals.expense : 0,
    })),
    transactions: txs.map((tx) => ({
      label: tx.counterparty || categoryLabel(tx.category, locale, t.common.uncategorized),
      meta: `${categoryLabel(tx.category, locale, t.common.uncategorized)} · ${timeFmt(new Date(tx.occurredAt))}`,
      amount: formatMoney(tx.type === "expense" ? -tx.amount : tx.amount, tx.currency, locale, {
        sign: tx.type === "income",
      }),
      income: tx.type === "income",
    })),
    budgets:
      period === "day"
        ? []
        : budgets.items.slice(0, 6).map((b) => ({
            name: categoryLabel(b, locale, b.name),
            line: t.budgets.spentOf(money(b.spent), money(b.amount)),
            pct: b.ratio,
            over: b.ratio > 1,
          })),
    reviewCount: summary.reviewCount,
    ctaUrl: appUrl,
    settingsUrl: `${appUrl}/settings`,
  };
  const subject = `${TITLES[locale][kind]} · ${title} — ${locale === "th" ? "จ่าย" : "spent"} ${money(totals.expense)}`;
  return { props, subject, empty: totals.count === 0 };
}

/** Insert the idempotency row; returns false if this notification was already handled. */
async function claim(userId: string, kind: string, periodKey: string) {
  const rows = await db
    .insert(notificationLog)
    .values({ userId, kind, periodKey })
    .onConflictDoNothing()
    .returning({ id: notificationLog.id });
  return rows.length > 0;
}

async function markError(userId: string, kind: string, periodKey: string, error: string) {
  await db
    .update(notificationLog)
    .set({ error })
    .where(
      and(eq(notificationLog.userId, userId), eq(notificationLog.kind, kind), eq(notificationLog.periodKey, periodKey)),
    );
}

export async function sendTestEmail(userId: string, email: string) {
  const settings = await getSettings(userId);
  const today = localDate(new Date(), settings.timezone);
  const { props, subject } = await buildReport(userId, settings, "test", today);
  await send(email, subject, props);
}

/**
 * Hourly tick: daily/weekly/monthly reports at each user's chosen local hour,
 * plus budget threshold alerts. Safe to run more than once per hour.
 */
export async function runNotifications(now = new Date()) {
  const users = await db
    .select({ id: user.id, email: user.email, settings: userSettings })
    .from(userSettings)
    .innerJoin(user, eq(user.id, userSettings.userId));
  const stats = { sent: 0, skipped: 0, failed: 0 };

  for (const u of users) {
    const s = u.settings;
    const tz = s.timezone;
    const hour = localHour(now, tz);
    const today = localDate(now, tz);
    const locale: Locale = s.locale === "th" ? "th" : "en";
    const jobs: { kind: Kind; key: string; anchor: string }[] = [];

    if (hour === s.digestHour) {
      if (s.digestEnabled) jobs.push({ kind: "daily", key: today, anchor: today });
      const weekday = Number(formatInTimeZone(now, tz, "i")); // 1 = Monday
      if (s.weeklyEnabled && weekday === 1) {
        const lastWeek = previousAnchor("week", today);
        jobs.push({ kind: "weekly", key: isoWeekKey(lastWeek), anchor: lastWeek });
      }
      if (s.monthlyEnabled && today.endsWith("-01")) {
        const lastMonth = previousAnchor("month", today);
        jobs.push({ kind: "monthly", key: lastMonth.slice(0, 7), anchor: lastMonth });
      }
    }

    for (const job of jobs) {
      if (!(await claim(u.id, job.kind, job.key))) continue;
      try {
        const { props, subject, empty } = await buildReport(u.id, s, job.kind, job.anchor);
        if (empty && job.kind === "daily" && !s.digestSendEmpty) {
          stats.skipped++;
          await markError(u.id, job.kind, job.key, "skipped: no activity");
          continue;
        }
        await send(u.email, subject, props);
        stats.sent++;
        metric("email.sent", 1, { kind: job.kind });
      } catch (err) {
        stats.failed++;
        metric("email.failed", 1, { kind: job.kind });
        await markError(u.id, job.kind, job.key, String(err).slice(0, 500));
        console.error("report email failed", job, err);
      }
    }

    if (s.budgetAlerts) {
      const status = await getBudgetStatus(u.id);
      for (const b of status.items) {
        const level = b.ratio >= 1 ? 100 : b.ratio >= 0.8 ? 80 : 0;
        if (!level) continue;
        // Claim both levels when jumping straight past 100 so we don't send 80 afterwards.
        const kind = `budget:${b.id}:${level}`;
        if (!(await claim(u.id, kind, status.month))) continue;
        if (level === 100) await claim(u.id, `budget:${b.id}:80`, status.month);
        try {
          const money = (n: number) => formatMoney(n, s.currency, locale);
          const name = categoryLabel(b, locale, b.name);
          const alert =
            locale === "th"
              ? level === 100
                ? `งบ "${name}" เกินแล้ว: ใช้ไป ${money(b.spent)} จาก ${money(b.amount)}`
                : `งบ "${name}" ใช้ไป ${formatPct(b.ratio, locale)} แล้ว (${money(b.spent)} จาก ${money(b.amount)})`
              : level === 100
                ? `You're over your "${name}" budget: ${money(b.spent)} of ${money(b.amount)}.`
                : `You've used ${formatPct(b.ratio, locale)} of your "${name}" budget (${money(b.spent)} of ${money(b.amount)}).`;
          const { props } = await buildReport(u.id, s, "monthly", today);
          await send(u.email, alert, {
            ...props,
            kind: "budget",
            subtitle: locale === "th" ? "แจ้งเตือนงบประมาณ" : "Budget alert",
            alert,
            preview: alert,
            transactions: [],
          });
          stats.sent++;
          metric("email.sent", 1, { kind: "budget" });
        } catch (err) {
          stats.failed++;
          await markError(u.id, kind, status.month, String(err).slice(0, 500));
          console.error("budget alert failed", err);
        }
      }
    }
  }
  return stats;
}
