import { describe, expect, it } from "vitest";
import { parseSlipQr, parseTLV } from "@/lib/slips/qr-payload";

function tlv(id: string, value: string) {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

describe("parseTLV", () => {
  it("parses nested EMV fields", () => {
    expect(parseTLV(tlv("00", "abc") + tlv("51", "TH"))).toEqual({ "00": "abc", "51": "TH" });
  });
  it("rejects truncated payloads", () => {
    expect(parseTLV("0005ab")).toBeNull();
  });
});

describe("parseSlipQr", () => {
  const inner = tlv("00", "000001") + tlv("01", "014") + tlv("02", "2026120314053412345678901");
  const payload = tlv("00", inner) + tlv("51", "TH") + tlv("91", "ABCD");

  it("extracts trans ref and bank", () => {
    const r = parseSlipQr(payload);
    expect(r).toMatchObject({
      transRef: "2026120314053412345678901",
      bankCode: "014",
      bankName: "Siam Commercial Bank",
      country: "TH",
    });
  });

  it("ignores PromptPay payment QRs and random text", () => {
    expect(parseSlipQr("00020101021129370016A000000677010111")).toBeNull();
    expect(parseSlipQr("https://example.com")).toBeNull();
  });
});
