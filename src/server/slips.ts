import "server-only";
import { del, get, put } from "@vercel/blob";
import { metric } from "@vercel/functions";
import { fromZonedTime } from "date-fns-tz";
import { and, desc, eq, ne } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { slip, transaction } from "@/db/schema";
import { extractSlip, ModelUnavailableError, type SlipExtraction } from "@/lib/slips/extract";
import type { SlipImage } from "@/lib/slips/ingest";
import { decodeSlipQr } from "@/lib/slips/qr";
import { listCategories, matchCategory, NotFoundError } from "./categories";
import { getSettings } from "./settings";
import { createTransaction, getTransaction } from "./transactions";

export type Slip = typeof slip.$inferSelect;

export type SlipResult = {
  slip: Slip;
  status: Slip["status"];
  transaction: Awaited<ReturnType<typeof getTransaction>> | null;
  message: string;
};

const REVIEW_THRESHOLD = 0.8;

function decideType(x: SlipExtraction, aliases: string[]): { type: "income" | "expense"; sure: boolean } {
  const norm = (s: string | null) => (s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  const mine = aliases.map((a) => norm(a)).filter(Boolean);
  const matches = (s: string | null) => {
    const n = norm(s);
    return n.length > 0 && mine.some((a) => n.includes(a) || a.includes(n));
  };
  if (mine.length) {
    if (matches(x.toName) || matches(x.toAccount)) return { type: "income", sure: true };
    if (matches(x.fromName) || matches(x.fromAccount)) return { type: "expense", sure: true };
  }
  return { type: x.suggestedType ?? "expense", sure: x.suggestedType !== null && mine.length > 0 };
}

/**
 * Full slip pipeline: store image, decode QR (dedupe), read with Claude,
 * create a transaction. Always returns a slip row (failed slips included).
 */
export async function processSlip(
  userId: string,
  image: SlipImage,
  opts: { note?: string | null; via?: "web" | "agent" | "api" } = {},
): Promise<SlipResult> {
  const started = Date.now();
  const via = opts.via ?? "web";

  // HEIC and huge photos: normalize to JPEG ≤ 2000px for storage + model.
  let { bytes, mimeType } = image;
  if (mimeType === "image/heic" || mimeType === "image/heif" || bytes.byteLength > 3 * 1024 * 1024) {
    bytes = await sharp(bytes, { failOn: "none" })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toBuffer();
    mimeType = "image/jpeg";
  }

  const ext = mimeType.split("/")[1] === "jpeg" ? "jpg" : mimeType.split("/")[1];
  const id = crypto.randomUUID();
  const blob = await put(`slips/${userId}/${id}.${ext}`, bytes, {
    access: "private",
    contentType: mimeType,
    addRandomSuffix: false,
  });

  const qr = await decodeSlipQr(bytes).catch(() => null);
  await db.insert(slip).values({
    id,
    userId,
    blobPathname: blob.pathname,
    mimeType,
    status: "processing",
    qrPayload: qr?.raw ?? null,
    bankCode: qr?.bankCode ?? null,
    via,
  });

  const finish = async (
    patch: Partial<typeof slip.$inferInsert>,
    message: string,
    tx: SlipResult["transaction"] = null,
  ): Promise<SlipResult> => {
    const [updated] = await db.update(slip).set(patch).where(eq(slip.id, id)).returning();
    metric("slip.processed", 1, { outcome: updated.status, via });
    metric("slip.latency_ms", Date.now() - started, { outcome: updated.status });
    return { slip: updated, status: updated.status, transaction: tx, message };
  };

  // Duplicate check by QR transaction reference.
  if (qr) {
    const [dup] = await db
      .select()
      .from(slip)
      .where(and(eq(slip.userId, userId), eq(slip.qrTransRef, qr.transRef), ne(slip.status, "duplicate")))
      .limit(1);
    if (dup) {
      const tx = dup.transactionId ? await getTransaction(userId, dup.transactionId).catch(() => null) : null;
      return finish(
        { status: "duplicate", duplicateOfSlipId: dup.id, transactionId: dup.transactionId, extracted: dup.extracted },
        "This slip was already recorded.",
        tx,
      );
    }
  }

  const [settings, categories] = await Promise.all([getSettings(userId), listCategories(userId)]);

  let x: SlipExtraction;
  try {
    x = await extractSlip({
      image: bytes,
      mimeType,
      categories: categories.map((c) => ({ name: c.name, type: c.type })),
      aliases: settings.aliases,
      note: opts.note,
    });
  } catch (err) {
    console.error("slip extraction failed", err);
    const busy = err instanceof ModelUnavailableError;
    const error = busy ? err.message : "Could not read the slip. Try a clearer image.";
    return finish({ status: "failed", error }, busy ? "Slip reader busy. Try again." : "Could not read the slip.");
  }

  if (!x.isSlip || x.amount === null || x.amount <= 0) {
    return finish(
      { status: "failed", extracted: x, error: x.reason ?? "No amount found on the image" },
      x.reason ?? "This does not look like a payment slip.",
    );
  }

  const { type, sure } = decideType(x, settings.aliases);
  const cat = matchCategory(categories, x.suggestedCategory, type);
  let occurredAt = new Date();
  if (x.dateTime) {
    const parsed = fromZonedTime(x.dateTime.replace(/Z|[+-]\d{2}:?\d{2}$/, ""), settings.timezone);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() < Date.now() + 86_400_000) occurredAt = parsed;
  }
  const counterparty = type === "expense" ? x.toName : x.fromName;
  const noteParts = [opts.note, x.memo].filter(Boolean);

  const needsReview = x.confidence < REVIEW_THRESHOLD || !qr || !sure || !cat;

  let created: Awaited<ReturnType<typeof createTransaction>>;
  try {
    // Claim the QR ref first; the partial unique index rejects a concurrent duplicate.
    await db
      .update(slip)
      .set({ qrTransRef: qr?.transRef ?? null })
      .where(eq(slip.id, id));
    created = await createTransaction(userId, {
      type,
      amount: x.amount,
      currency: x.currency ?? settings.currency,
      occurredAt,
      categoryId: cat?.id ?? null,
      counterparty: counterparty ?? null,
      note: noteParts.length ? noteParts.join(" · ") : null,
      source: "slip",
      slipId: id,
      needsReview,
    });
  } catch (err) {
    const e = err as { constraint?: string; cause?: { constraint?: string } };
    if ((e.constraint ?? e.cause?.constraint) === "slip_user_qr_ref") {
      return finish({ status: "duplicate", qrTransRef: null, extracted: x }, "This slip was already recorded.");
    }
    throw err;
  }

  const tx = await getTransaction(userId, created.id);
  return finish(
    {
      status: "done",
      extracted: x,
      confidence: x.confidence,
      transactionId: created.id,
      bankCode: qr?.bankCode ?? null,
    },
    needsReview ? "Recorded — please double-check the details." : "Recorded.",
    tx,
  );
}

export async function listSlips(userId: string, limit = 50) {
  return db.select().from(slip).where(eq(slip.userId, userId)).orderBy(desc(slip.createdAt)).limit(limit);
}

export async function getSlip(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(slip)
    .where(and(eq(slip.id, id), eq(slip.userId, userId)));
  if (!row) throw new NotFoundError("slip");
  return row;
}

/** Stream the private slip image for its owner. */
export async function getSlipImage(userId: string, id: string) {
  const row = await getSlip(userId, id);
  const res = await get(row.blobPathname, { access: "private" });
  if (!res) throw new NotFoundError("slip image");
  return { stream: res.stream, contentType: row.mimeType };
}

export async function deleteSlip(userId: string, id: string, opts: { deleteTransaction?: boolean } = {}) {
  const row = await getSlip(userId, id);
  if (opts.deleteTransaction && row.transactionId && row.status === "done") {
    await db.delete(transaction).where(and(eq(transaction.id, row.transactionId), eq(transaction.userId, userId)));
  }
  await db.delete(slip).where(eq(slip.id, id));
  await del(row.blobPathname).catch(() => undefined);
}
