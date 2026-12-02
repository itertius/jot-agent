/** Downscale big photos in the browser so uploads stay well under the 4 MB limit. */
export async function prepareImage(file: File): Promise<File> {
  const TARGET = 1.8 * 1024 * 1024;
  if (file.size <= TARGET && /image\/(jpeg|png|webp)/.test(file.type)) return file;
  if (!/image\/(jpeg|png|webp)/.test(file.type)) {
    // HEIC etc. can't be decoded by canvas in most browsers; let the server convert.
    return file;
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", 0.88),
  );
  return new File([blob], `${file.name.replace(/\.\w+$/, "")}.jpg`, { type: "image/jpeg" });
}
