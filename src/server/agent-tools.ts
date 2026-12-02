import "server-only";
import { z } from "zod";
import { appUrl } from "@/lib/config";
import { fromBase64, fromUrl, SlipInputError } from "@/lib/slips/ingest";
import { getBudgetStatus, setBudget } from "./budgets";
import { createCategory, listCategories } from "./categories";
import { createRecurring, listRecurring } from "./recurring";
import { getSettings } from "./settings";
import { processSlip } from "./slips";
import { getSummary } from "./summary";
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  type TransactionWithCategory,
  updateTransaction,
} from "./transactions";

/** Compact, agent-friendly shape for a transaction. */
export function txView(tx: TransactionWithCategory | null) {
  if (!tx) return null;
  return {
    id: tx.id,
    type: tx.type,
    amount: tx.amount,
    currency: tx.currency,
    occurred_at: new Date(tx.occurredAt).toISOString(),
    category: tx.category?.name ?? null,
    counterparty: tx.counterparty,
    note: tx.note,
    source: tx.source,
    needs_review: tx.needsReview,
    url: `${appUrl}/transactions?edit=${tx.id}`,
  };
}

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD");

/**
 * Tool catalog shared by the MCP server. Each tool: description, zod input,
 * and a run(userId, input) that returns JSON-serializable data.
 */
export const agentTools = {
  upload_slip: {
    title: "Upload payment slip",
    description:
      "Record a transaction from a bank transfer slip / e-receipt image. Pass the image as a URL (Discord attachment URLs are allowed) or base64. " +
      "Returns the created transaction, or status 'duplicate' if this slip was already recorded, or 'failed' with a reason.",
    input: z
      .object({
        image_url: z.string().url().optional().describe("HTTPS URL of the image (e.g. a Discord attachment URL)"),
        image_base64: z.string().optional().describe("Base64 image data (data: URL prefix allowed)"),
        note: z.string().max(200).optional().describe("Optional note from the user, e.g. 'dinner with team'"),
      })
      .refine(
        (v) => Boolean(v.image_url) !== Boolean(v.image_base64),
        "Provide exactly one of image_url or image_base64",
      ),
    run: async (userId: string, i: { image_url?: string; image_base64?: string; note?: string }) => {
      const image = i.image_url ? await fromUrl(i.image_url) : fromBase64(i.image_base64!);
      const r = await processSlip(userId, image, { note: i.note ?? null, via: "agent" });
      const x = (r.slip.extracted ?? {}) as Record<string, unknown>;
      return {
        status: r.status,
        message: r.message,
        slip_id: r.slip.id,
        transaction: txView(r.transaction),
        slip: {
          from: x.fromName ?? null,
          to: x.toName ?? null,
          bank_ref: x.refNo ?? null,
          confidence: r.slip.confidence,
        },
        error: r.slip.error,
      };
    },
  },

  add_transaction: {
    title: "Add transaction",
    description:
      "Log income or an expense by hand, e.g. 'spent 120 on lunch'. Category is matched by name (English or Thai); omit if unsure.",
    input: z.object({
      type: z.enum(["income", "expense"]),
      amount: z.number().positive(),
      category: z.string().optional().describe("Category name, e.g. 'Food & Drink'. See list_categories."),
      counterparty: z.string().max(120).optional().describe("Who was paid / who paid"),
      note: z.string().max(500).optional(),
      occurred_at: z.string().optional().describe("ISO 8601 date-time. Defaults to now."),
      currency: z.string().length(3).optional(),
    }),
    run: async (
      userId: string,
      i: {
        type: "income" | "expense";
        amount: number;
        category?: string;
        counterparty?: string;
        note?: string;
        occurred_at?: string;
        currency?: string;
      },
    ) => {
      const tx = await createTransaction(userId, {
        type: i.type,
        amount: i.amount,
        category: i.category,
        counterparty: i.counterparty,
        note: i.note,
        occurredAt: i.occurred_at ? new Date(i.occurred_at) : undefined,
        currency: i.currency,
        source: "agent",
      });
      return { transaction: txView(await getTransaction(userId, tx.id)) };
    },
  },

  list_transactions: {
    title: "List transactions",
    description:
      "Search transactions. Use period (day|week|month|year) + date (YYYY-MM-DD, default today) or explicit from/to ISO times.",
    input: z.object({
      period: z.enum(["day", "week", "month", "year"]).optional(),
      date: ymd.optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      type: z.enum(["income", "expense"]).optional(),
      category: z.string().optional(),
      q: z.string().max(100).optional().describe("Search payee and note"),
      needs_review: z.boolean().optional(),
      limit: z.number().int().min(1).max(200).default(30),
    }),
    run: async (
      userId: string,
      i: {
        period?: "day" | "week" | "month" | "year";
        date?: string;
        from?: string;
        to?: string;
        type?: "income" | "expense";
        category?: string;
        q?: string;
        needs_review?: boolean;
        limit?: number;
      },
    ) => {
      const rows = await listTransactions(userId, {
        period: i.period,
        date: i.date,
        from: i.from ? new Date(i.from) : undefined,
        to: i.to ? new Date(i.to) : undefined,
        type: i.type,
        category: i.category,
        q: i.q,
        needsReview: i.needs_review,
        limit: i.limit ?? 30,
      });
      return { count: rows.length, transactions: rows.map(txView) };
    },
  },

  update_transaction: {
    title: "Update transaction",
    description: "Fix a transaction (amount, category, type, payee, note, date). Editing also marks it reviewed.",
    input: z.object({
      id: z.string(),
      type: z.enum(["income", "expense"]).optional(),
      amount: z.number().positive().optional(),
      category: z.string().optional(),
      counterparty: z.string().max(120).optional(),
      note: z.string().max(500).optional(),
      occurred_at: z.string().optional(),
    }),
    run: async (
      userId: string,
      i: {
        id: string;
        type?: "income" | "expense";
        amount?: number;
        category?: string;
        counterparty?: string;
        note?: string;
        occurred_at?: string;
      },
    ) => {
      await updateTransaction(userId, i.id, {
        type: i.type,
        amount: i.amount,
        category: i.category,
        counterparty: i.counterparty,
        note: i.note,
        occurredAt: i.occurred_at ? new Date(i.occurred_at) : undefined,
      });
      return { transaction: txView(await getTransaction(userId, i.id)) };
    },
  },

  delete_transaction: {
    title: "Delete transaction",
    description: "Delete a transaction by id. Confirm with the user first.",
    input: z.object({ id: z.string() }),
    run: async (userId: string, i: { id: string }) => {
      await deleteTransaction(userId, i.id);
      return { deleted: i.id };
    },
  },

  get_summary: {
    title: "Get summary",
    description:
      "Totals for a period: income, expense, net, savings rate, spending by category, top payees, comparison with the previous period, and review queue size.",
    input: z.object({
      period: z.enum(["day", "week", "month", "year"]).default("month"),
      date: ymd.optional().describe("Any date inside the period, default today"),
    }),
    run: async (userId: string, i: { period?: "day" | "week" | "month" | "year"; date?: string }) => {
      const s = await getSummary(userId, i.period ?? "month", i.date);
      return {
        period: s.period,
        range: s.range,
        currency: s.currency,
        totals: s.totals,
        previous_period: s.previous,
        by_category: s.byCategory.map((c) => ({ category: c.name, type: c.type, total: c.total, count: c.n })),
        top_payees: s.topCounterparties,
        needs_review: s.reviewCount,
      };
    },
  },

  list_categories: {
    title: "List categories",
    description: "All active categories (English + Thai names).",
    input: z.object({}),
    run: async (userId: string) => {
      const cats = await listCategories(userId);
      return { categories: cats.map((c) => ({ name: c.name, name_th: c.nameTh, type: c.type })) };
    },
  },

  create_category: {
    title: "Create category",
    description: "Add a new category.",
    input: z.object({
      name: z.string().min(1).max(40),
      name_th: z.string().max(40).optional(),
      type: z.enum(["income", "expense"]),
    }),
    run: async (userId: string, i: { name: string; name_th?: string; type: "income" | "expense" }) => {
      const c = await createCategory(userId, { name: i.name, nameTh: i.name_th, type: i.type });
      return { category: { name: c.name, name_th: c.nameTh, type: c.type } };
    },
  },

  list_review_queue: {
    title: "List review queue",
    description: "Transactions flagged for review (low-confidence slip reads, unknown direction or category).",
    input: z.object({}),
    run: async (userId: string) => {
      const rows = await listTransactions(userId, { needsReview: true, limit: 50 });
      return { count: rows.length, transactions: rows.map(txView) };
    },
  },

  get_budget_status: {
    title: "Get budget status",
    description: "This month's budgets: limit, spent, remaining, ratio. Use it to answer 'can I afford X?'.",
    input: z.object({ date: ymd.optional() }),
    run: async (userId: string, i: { date?: string }) => {
      const [b, s] = await Promise.all([getBudgetStatus(userId, i.date), getSettings(userId)]);
      return {
        month: b.month,
        currency: s.currency,
        budgets: b.items.map((x) => ({
          category: x.categoryId ? x.name : "TOTAL",
          limit: x.amount,
          spent: x.spent,
          remaining: x.remaining,
          used_ratio: Math.round(x.ratio * 1000) / 1000,
        })),
      };
    },
  },

  set_budget: {
    title: "Set budget",
    description: "Set a monthly budget. Omit category for the overall monthly budget. amount 0 removes it.",
    input: z.object({ category: z.string().optional(), amount: z.number().min(0) }),
    run: async (userId: string, i: { category?: string; amount: number }) => {
      const b = await setBudget(userId, { category: i.category, amount: i.amount });
      return { budget: b ? { amount: b.amount, category: i.category ?? "TOTAL" } : null };
    },
  },

  add_recurring: {
    title: "Add recurring transaction",
    description:
      "Create a repeating income/expense (rent, subscription, salary). monthly: day_of = 1-31; weekly: day_of = 0 (Sun) to 6 (Sat).",
    input: z.object({
      type: z.enum(["income", "expense"]),
      amount: z.number().positive(),
      frequency: z.enum(["weekly", "monthly"]),
      day_of: z.number().int().min(0).max(31),
      category: z.string().optional(),
      counterparty: z.string().max(120).optional(),
      note: z.string().max(500).optional(),
      start_on: ymd.optional(),
    }),
    run: async (
      userId: string,
      i: {
        type: "income" | "expense";
        amount: number;
        frequency: "weekly" | "monthly";
        day_of: number;
        category?: string;
        counterparty?: string;
        note?: string;
        start_on?: string;
      },
    ) => {
      const r = await createRecurring(userId, {
        type: i.type,
        amount: i.amount,
        frequency: i.frequency,
        dayOf: i.day_of,
        category: i.category,
        counterparty: i.counterparty,
        note: i.note,
        startOn: i.start_on,
      });
      return { recurring: { id: r.id, next_run_on: r.nextRunOn, amount: r.amount, frequency: r.frequency } };
    },
  },

  list_recurring: {
    title: "List recurring transactions",
    description: "All recurring rules with their next run date.",
    input: z.object({}),
    run: async (userId: string) => {
      const rules = await listRecurring(userId);
      return {
        recurring: rules.map((r) => ({
          id: r.id,
          type: r.type,
          amount: r.amount,
          frequency: r.frequency,
          day_of: r.dayOf,
          counterparty: r.counterparty,
          next_run_on: r.nextRunOn,
          active: r.active,
        })),
      };
    },
  },
} as const;

export { SlipInputError };
