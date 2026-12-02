import "server-only";
import jsQR from "jsqr";
import sharp, { type Sharp } from "sharp";
import { parseSlipQr, type SlipQr } from "./qr-payload";

async function tryDecode(img: Sharp): Promise<string | null> {
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const code = jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), info.width, info.height, {
    inversionAttempts: "attemptBoth",
  });
  return code?.data ?? null;
}

/** Find and parse the slip QR. Tries a few scales/contrast passes. */
export async function decodeSlipQr(bytes: Buffer): Promise<SlipQr | null> {
  const base = sharp(bytes, { failOn: "none" }).rotate();
  const meta = await base.metadata();
  const width = meta.width ?? 1000;
  const attempts: Sharp[] = [
    base.clone().resize({ width: Math.min(width, 1400), withoutEnlargement: true }),
    base
      .clone()
      .resize({ width: Math.min(width, 900), withoutEnlargement: true })
      .grayscale()
      .normalize(),
    base
      .clone()
      .resize({ width: Math.max(width, 1600) })
      .grayscale()
      .threshold(140),
  ];
  for (const img of attempts) {
    try {
      const text = await tryDecode(img);
      if (text) {
        const parsed = parseSlipQr(text);
        if (parsed) return parsed;
      }
    } catch {
      // try next pass
    }
  }
  return null;
}
