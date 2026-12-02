import "server-only";
import { MAX_SLIP_BYTES, slipImageHosts } from "@/lib/config";

export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;

export class SlipInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SlipInputError";
  }
}

export type SlipImage = { bytes: Buffer; mimeType: string };

function sniffMime(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (b.subarray(4, 8).toString() === "ftyp") return "image/heic";
  return null;
}

function check(bytes: Buffer): SlipImage {
  if (bytes.byteLength === 0) throw new SlipInputError("Empty image");
  if (bytes.byteLength > MAX_SLIP_BYTES) throw new SlipInputError("Image is larger than 8 MB");
  const mimeType = sniffMime(bytes);
  if (!mimeType) throw new SlipInputError("Unsupported image type (use JPEG, PNG, WebP or HEIC)");
  return { bytes, mimeType };
}

export async function fromFile(file: File): Promise<SlipImage> {
  if (file.size > MAX_SLIP_BYTES) throw new SlipInputError("Image is larger than 8 MB");
  return check(Buffer.from(await file.arrayBuffer()));
}

export function fromBase64(data: string): SlipImage {
  const clean = data.replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "");
  if (clean.length > (MAX_SLIP_BYTES * 4) / 3 + 4) throw new SlipInputError("Image is larger than 8 MB");
  return check(Buffer.from(clean, "base64"));
}

/** Fetch an image from an allowlisted host (SSRF guard: https only, no redirects off-list). */
export async function fromUrl(raw: string): Promise<SlipImage> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SlipInputError("Invalid image URL");
  }
  const allowed = (u: URL) => u.protocol === "https:" && slipImageHosts.includes(u.hostname.toLowerCase());
  if (!allowed(url)) {
    throw new SlipInputError(`Image host not allowed. Allowed: ${slipImageHosts.join(", ")}`);
  }
  let res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  for (let hops = 0; res.status >= 300 && res.status < 400 && hops < 3; hops++) {
    const next = new URL(res.headers.get("location") ?? "", url);
    if (!allowed(next)) throw new SlipInputError("Image URL redirected to a disallowed host");
    url = next;
    res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  }
  if (!res.ok) throw new SlipInputError(`Could not download image (HTTP ${res.status})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_SLIP_BYTES) throw new SlipInputError("Image is larger than 8 MB");
  const reader = res.body?.getReader();
  if (!reader) throw new SlipInputError("Empty response");
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_SLIP_BYTES) {
      await reader.cancel();
      throw new SlipInputError("Image is larger than 8 MB");
    }
    chunks.push(value);
  }
  return check(Buffer.concat(chunks));
}
