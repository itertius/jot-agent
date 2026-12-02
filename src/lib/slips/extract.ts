import "server-only";
import { google } from "@ai-sdk/google";
import { generateText, type LanguageModel, Output } from "ai";
import { z } from "zod";
import { slipModel } from "@/lib/config";

/** "google/<id>" + GOOGLE_GENERATIVE_AI_API_KEY → Google directly; anything else → AI Gateway. */
function resolveModel(id: string): LanguageModel {
  if (id.startsWith("google/") && process.env.GOOGLE_GENERATIVE_AI_API_KEY) return google(id.slice("google/".length));
  return id;
}

/** Free Gemini models are often "high demand"; fall back to other Flash models before giving up. */
const GEMINI_FALLBACKS = ["google/gemini-flash-latest", "google/gemini-3.7-flash", "google/gemini-flash-lite-latest"];

function modelChain(): string[] {
  if (!slipModel.startsWith("google/")) return [slipModel];
  return [slipModel, ...GEMINI_FALLBACKS.filter((m) => m !== slipModel)];
}

/** Thrown when every model was busy or unreachable (not a problem with the image). */
export class ModelUnavailableError extends Error {
  constructor(cause: unknown) {
    super("The slip reader is busy right now. Try again in a minute.", { cause });
    this.name = "ModelUnavailableError";
  }
}

export const slipExtraction = z.object({
  isSlip: z.boolean().describe("true only if the image is a bank transfer / payment slip or e-receipt"),
  reason: z.string().nullable().describe("If not a slip, short reason. Otherwise null."),
  amount: z.number().nullable().describe("Transferred amount as a number, no currency symbols or commas"),
  currency: z.string().nullable().describe("ISO 4217 code, usually THB"),
  dateTime: z
    .string()
    .nullable()
    .describe(
      "Transaction local date-time as ISO 8601 without timezone, e.g. 2026-12-03T14:05:00. Convert Thai Buddhist Era years (e.g. 2569 / 69) to Gregorian (2026).",
    ),
  fromName: z.string().nullable(),
  fromBank: z.string().nullable(),
  fromAccount: z.string().nullable().describe("Masked account number as printed, e.g. xxx-x-x1234-x"),
  toName: z.string().nullable(),
  toBank: z.string().nullable(),
  toAccount: z.string().nullable(),
  memo: z.string().nullable().describe("Note/memo printed on the slip, if any"),
  refNo: z.string().nullable().describe("Transaction reference number printed on the slip"),
  fee: z.number().nullable(),
  suggestedCategory: z.string().nullable().describe("Best matching category name from the provided list, or null"),
  suggestedType: z
    .enum(["income", "expense"])
    .nullable()
    .describe("expense if the user sent money, income if the user received it, null if unsure"),
  confidence: z.number().min(0).max(1).describe("Confidence that amount and date are read correctly"),
});
export type SlipExtraction = z.infer<typeof slipExtraction>;

export async function extractSlip(params: {
  image: Uint8Array;
  mimeType: string;
  categories: { name: string; type: "income" | "expense" }[];
  aliases: string[];
  note?: string | null;
}): Promise<SlipExtraction> {
  const categoryList = params.categories.map((c) => `- ${c.name} (${c.type})`).join("\n");
  const aliasLine = params.aliases.length
    ? `The user's own names/accounts: ${params.aliases.join(", ")}. If the sender matches, it is an expense; if the receiver matches, it is income.`
    : "The user's own names are unknown. Slips the user uploads are usually money they sent (expense) unless clearly received.";

  let lastError: unknown;
  for (const modelId of modelChain()) {
    try {
      return await readWith(modelId, params, aliasLine, categoryList);
    } catch (err) {
      lastError = err;
      console.warn(`slip model ${modelId} failed`, err instanceof Error ? err.message : err);
    }
  }
  throw new ModelUnavailableError(lastError);
}

async function readWith(
  modelId: string,
  params: { image: Uint8Array; mimeType: string; note?: string | null },
  aliasLine: string,
  categoryList: string,
): Promise<SlipExtraction> {
  const { output } = await generateText({
    model: resolveModel(modelId),
    maxRetries: 1,
    temperature: 0,
    output: Output.object({ schema: slipExtraction }),
    system:
      "You read Thai and international bank transfer slips, PromptPay receipts and e-wallet receipts. " +
      "Extract fields exactly as printed. Never invent values: use null when a field is not visible. " +
      "Thai months: ม.ค.=Jan ก.พ.=Feb มี.ค.=Mar เม.ย.=Apr พ.ค.=May มิ.ย.=Jun ก.ค.=Jul ส.ค.=Aug ก.ย.=Sep ต.ค.=Oct พ.ย.=Nov ธ.ค.=Dec. " +
      "Buddhist Era year = Gregorian + 543.",
    messages: [
      {
        role: "user",
        content: [
          { type: "file", mediaType: params.mimeType, data: params.image },
          {
            type: "text",
            text: [
              aliasLine,
              params.note ? `User note sent with the slip: "${params.note}"` : "",
              "Pick suggestedCategory from this list (match the payee/memo; transfers to people with no hint -> Transfer out / Transfer in):",
              categoryList,
            ]
              .filter(Boolean)
              .join("\n"),
          },
        ],
      },
    ],
  });
  return output;
}
