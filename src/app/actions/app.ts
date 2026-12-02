"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { requireUser } from "@/lib/session";
import { fromFile, SlipInputError } from "@/lib/slips/ingest";
import { setBudget } from "@/server/budgets";
import { createCategory, NotFoundError, updateCategory } from "@/server/categories";
import { createRecurring, deleteRecurring, setRecurringActive } from "@/server/recurring";
import { updateSettings } from "@/server/settings";
import { deleteSlip, processSlip } from "@/server/slips";
import { createTransaction, deleteTransaction, updateTransaction } from "@/server/transactions";

export type ActionResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: (userId: string) => Promise<T>, paths: string[] = ["/"]): Promise<ActionResult<T>> {
  const user = await requireUser();
  try {
    const data = await fn(user.id);
    for (const p of paths) revalidatePath(p, p === "/" ? "layout" : "page");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof ZodError)
      return { ok: false, error: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
    if (err instanceof NotFoundError || err instanceof SlipInputError) return { ok: false, error: err.message };
    if (err instanceof Error && err.name === "RangeError") return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "Something went wrong" };
  }
}

type TxForm = {
  type: "income" | "expense";
  amount: number;
  occurredAt: string;
  categoryId: string | null;
  counterparty?: string | null;
  note?: string | null;
};

export async function saveTransactionAction(id: string | null, form: TxForm) {
  return run(async (userId) => {
    const input = { ...form, occurredAt: new Date(form.occurredAt) };
    if (id) return updateTransaction(userId, id, input);
    return createTransaction(userId, { ...input, source: "manual" });
  });
}

export async function deleteTransactionAction(id: string) {
  return run((userId) => deleteTransaction(userId, id));
}

export async function markReviewedAction(id: string) {
  return run((userId) => updateTransaction(userId, id, { needsReview: false }));
}

export async function uploadSlipAction(formData: FormData) {
  return run(async (userId) => {
    const file = formData.get("file");
    if (!(file instanceof File)) throw new SlipInputError("No file");
    const note = formData.get("note");
    const result = await processSlip(userId, await fromFile(file), {
      note: typeof note === "string" && note ? note : null,
      via: "web",
    });
    return { status: result.status, message: result.message, slipId: result.slip.id, transaction: result.transaction };
  });
}

export async function deleteSlipAction(id: string, deleteTx: boolean) {
  return run((userId) => deleteSlip(userId, id, { deleteTransaction: deleteTx }));
}

export async function setBudgetAction(categoryId: string | null, amount: number) {
  return run((userId) => setBudget(userId, { categoryId, amount }));
}

export async function createRecurringAction(input: {
  type: "income" | "expense";
  amount: number;
  categoryId: string | null;
  counterparty?: string | null;
  note?: string | null;
  frequency: "weekly" | "monthly";
  dayOf: number;
}) {
  return run((userId) => createRecurring(userId, input));
}

export async function toggleRecurringAction(id: string, active: boolean) {
  return run((userId) => setRecurringActive(userId, id, active));
}

export async function deleteRecurringAction(id: string) {
  return run((userId) => deleteRecurring(userId, id));
}

export async function updateSettingsAction(input: Parameters<typeof updateSettings>[1]) {
  return run((userId) => updateSettings(userId, input));
}

export async function createCategoryAction(input: {
  name: string;
  nameTh?: string | null;
  type: "income" | "expense";
}) {
  return run((userId) => createCategory(userId, input));
}

export async function updateCategoryAction(
  id: string,
  input: { name?: string; nameTh?: string | null; archived?: boolean },
) {
  return run((userId) => updateCategory(userId, id, input));
}
