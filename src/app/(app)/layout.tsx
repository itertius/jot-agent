import { and, count, eq } from "drizzle-orm";
import { AppSidebar } from "@/components/app-sidebar";
import { HeaderBrand } from "@/components/header-brand";
import { I18nProvider, PrefsProvider } from "@/components/i18n-provider";
import { LiveSync } from "@/components/live-sync";
import { LocaleToggle, ThemeToggle } from "@/components/toggles";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { db } from "@/db";
import { transaction } from "@/db/schema";
import { getDict } from "@/lib/locale";
import { requireUser } from "@/lib/session";
import { getSettings } from "@/server/settings";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [{ locale, t }, settings, [{ n: reviewCount }]] = await Promise.all([
    getDict(),
    getSettings(user.id),
    db
      .select({ n: count() })
      .from(transaction)
      .where(and(eq(transaction.userId, user.id), eq(transaction.needsReview, true))),
  ]);

  return (
    <I18nProvider locale={locale}>
      <PrefsProvider value={{ currency: settings.currency, timezone: settings.timezone }}>
        <LiveSync />
        <SidebarProvider>
          <AppSidebar
            user={{
              name: user.name,
              email: user.email,
              image: user.image,
            }}
            reviewCount={reviewCount}
          />
          <SidebarInset>
            <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur md:rounded-t-xl">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5" />
              <HeaderBrand />
              <div className="ml-auto flex items-center gap-2">
                <LocaleToggle locale={locale} label={t.nav.language} />
                <ThemeToggle label={t.nav.theme} />
              </div>
            </header>
            <div className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6 lg:p-8">{children}</div>
          </SidebarInset>
        </SidebarProvider>
      </PrefsProvider>
    </I18nProvider>
  );
}
