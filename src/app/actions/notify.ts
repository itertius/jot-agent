"use server";

import { requireUser } from "@/lib/session";
import { sendTestEmail } from "@/server/notify";

export async function sendTestEmailAction(): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  try {
    await sendTestEmail(user.id, user.email);
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send" };
  }
}
