import { Lightbulb } from "lucide-react";
import Link from "next/link";
import { SlipHistory } from "@/components/slips/slip-history";
import { SlipUploader } from "@/components/slips/slip-uploader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getDict } from "@/lib/locale";
import { requireUser } from "@/lib/session";
import { getSettings } from "@/server/settings";
import { listSlips } from "@/server/slips";

export const metadata = { title: "Slips" };

export default async function SlipsPage() {
  const user = await requireUser();
  const [{ t }, slips, settings] = await Promise.all([getDict(), listSlips(user.id, 60), getSettings(user.id)]);
  return (
    <div className="space-y-8">
      <h1 className="font-heading text-3xl font-bold">{t.slips.title}</h1>
      <SlipUploader />
      {settings.aliases.length === 0 && (
        <Alert className="rounded-2xl">
          <Lightbulb />
          <AlertTitle>{t.slips.tipTitle}</AlertTitle>
          <AlertDescription>
            <Link href="/settings#aliases" className="underline-offset-4 hover:underline">
              {t.slips.tip}
            </Link>
          </AlertDescription>
        </Alert>
      )}
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-semibold">{t.slips.history}</h2>
        <SlipHistory slips={slips} />
      </section>
    </div>
  );
}
