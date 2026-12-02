import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const userId = () =>
  text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });
const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const txType = pgEnum("tx_type", ["income", "expense"]);
export const txSource = pgEnum("tx_source", ["manual", "slip", "agent", "recurring"]);
export const slipStatus = pgEnum("slip_status", ["processing", "done", "failed", "duplicate"]);
export const recurFreq = pgEnum("recur_freq", ["weekly", "monthly"]);
export const digestKind = pgEnum("digest_kind", ["daily", "weekly", "monthly"]);

export const category = pgTable(
  "category",
  {
    id: id(),
    userId: userId(),
    name: text().notNull(),
    nameTh: text(),
    type: txType().notNull(),
    icon: text().notNull().default("circle"),
    color: text().notNull().default("chart-1"),
    archived: boolean().notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("category_user_name_type").on(t.userId, t.type, sql`lower(${t.name})`)],
);

export const slip = pgTable(
  "slip",
  {
    id: id(),
    userId: userId(),
    blobPathname: text().notNull(),
    mimeType: text().notNull(),
    status: slipStatus().notNull().default("processing"),
    extracted: jsonb().$type<Record<string, unknown>>(),
    qrTransRef: text(),
    qrPayload: text(),
    bankCode: text(),
    confidence: real(),
    error: text(),
    transactionId: text(),
    duplicateOfSlipId: text(),
    via: text().notNull().default("web"),
    ...timestamps,
  },
  (t) => [
    index("slip_user_created").on(t.userId, t.createdAt),
    uniqueIndex("slip_user_qr_ref")
      .on(t.userId, t.qrTransRef)
      .where(sql`${t.qrTransRef} is not null and ${t.status} <> 'duplicate'`),
  ],
);

export const transaction = pgTable(
  "transaction",
  {
    id: id(),
    userId: userId(),
    type: txType().notNull(),
    amount: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(),
    currency: text().notNull().default("THB"),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    categoryId: text().references(() => category.id, { onDelete: "set null" }),
    counterparty: text(),
    note: text(),
    source: txSource().notNull().default("manual"),
    slipId: text().references(() => slip.id, { onDelete: "set null" }),
    recurringRuleId: text(),
    needsReview: boolean().notNull().default(false),
    ...timestamps,
  },
  (t) => [index("tx_user_occurred").on(t.userId, t.occurredAt), index("tx_user_category").on(t.userId, t.categoryId)],
);

/** Monthly budget. categoryId null = overall monthly spending budget. */
export const budget = pgTable(
  "budget",
  {
    id: id(),
    userId: userId(),
    categoryId: text().references(() => category.id, { onDelete: "cascade" }),
    amount: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(),
    ...timestamps,
  },
  (t) => [unique("budget_user_category").on(t.userId, t.categoryId).nullsNotDistinct()],
);

export const recurringRule = pgTable(
  "recurring_rule",
  {
    id: id(),
    userId: userId(),
    type: txType().notNull(),
    amount: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(),
    categoryId: text().references(() => category.id, { onDelete: "set null" }),
    counterparty: text(),
    note: text(),
    frequency: recurFreq().notNull(),
    /** monthly: 1-31 (clamped to month length); weekly: 0=Sun..6=Sat */
    dayOf: smallint().notNull(),
    nextRunOn: text().notNull(), // yyyy-MM-dd in user timezone
    active: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [index("recurring_next").on(t.active, t.nextRunOn)],
);

export const userSettings = pgTable("user_settings", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  locale: text().notNull().default("en"),
  timezone: text().notNull().default("Asia/Bangkok"),
  currency: text().notNull().default("THB"),
  /** Names / account numbers that identify the user on slips (decides income vs expense). */
  aliases: jsonb().$type<string[]>().notNull().default([]),
  digestEnabled: boolean().notNull().default(true),
  digestHour: smallint().notNull().default(21),
  digestSendEmpty: boolean().notNull().default(false),
  weeklyEnabled: boolean().notNull().default(true),
  monthlyEnabled: boolean().notNull().default(true),
  budgetAlerts: boolean().notNull().default(true),
  ...timestamps,
});

/** Idempotency log for scheduled emails/alerts. */
export const notificationLog = pgTable(
  "notification_log",
  {
    id: id(),
    userId: userId(),
    kind: text().notNull(), // daily | weekly | monthly | budget:<id>:<80|100>
    periodKey: text().notNull(), // e.g. 2026-12-03, 2026-W49, 2026-12
    sentAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    error: text(),
    attempts: integer().notNull().default(1),
  },
  (t) => [uniqueIndex("notification_unique").on(t.userId, t.kind, t.periodKey)],
);
