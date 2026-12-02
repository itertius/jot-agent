// Pure parsing for Thai bank-slip "mini QR" payloads (EMVCo-style TLV).
// Kept free of server-only imports so it can be unit tested.

export type TLV = Record<string, string>;

/** Parse an EMV TLV string: 2-char id, 2-digit length, value. */
export function parseTLV(input: string): TLV | null {
  const out: TLV = {};
  let i = 0;
  while (i < input.length) {
    if (i + 4 > input.length) return null;
    const id = input.slice(i, i + 2);
    const len = Number(input.slice(i + 2, i + 4));
    if (!Number.isInteger(len) || len < 0) return null;
    const value = input.slice(i + 4, i + 4 + len);
    if (value.length !== len) return null;
    out[id] = value;
    i += 4 + len;
  }
  return out;
}

export const THAI_BANKS: Record<string, string> = {
  "002": "Bangkok Bank",
  "004": "Kasikornbank",
  "006": "Krungthai Bank",
  "011": "TMBThanachart (ttb)",
  "014": "Siam Commercial Bank",
  "017": "Citibank",
  "022": "CIMB Thai",
  "024": "UOB",
  "025": "Bank of Ayudhya (Krungsri)",
  "030": "Government Savings Bank",
  "033": "Government Housing Bank",
  "034": "BAAC",
  "066": "Islamic Bank of Thailand",
  "067": "Tisco",
  "069": "Kiatnakin Phatra",
  "070": "ICBC Thai",
  "071": "Thai Credit Bank",
  "073": "LH Bank",
};

export type SlipQr = {
  raw: string;
  transRef: string;
  bankCode: string | null;
  bankName: string | null;
  country: string | null;
};

/**
 * Extract the transaction reference from a Thai slip QR payload.
 * Layout: 00 { 00: API id "000001", 01: sending bank code, 02: trans ref } 51: "TH" 91: CRC
 */
export function parseSlipQr(raw: string): SlipQr | null {
  const text = raw.trim();
  const top = parseTLV(text);
  if (!top?.["00"]) return null;
  const inner = parseTLV(top["00"]);
  if (!inner?.["02"] || inner["00"] !== "000001") return null;
  const bankCode = inner["01"] ?? null;
  return {
    raw: text,
    transRef: inner["02"],
    bankCode,
    bankName: bankCode ? (THAI_BANKS[bankCode] ?? null) : null,
    country: top["51"] ?? null,
  };
}
