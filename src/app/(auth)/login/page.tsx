import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { LocaleToggle, ThemeToggle } from "@/components/toggles";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDict } from "@/lib/locale";
import { getSession } from "@/lib/session";
import { LoginButtons } from "./login-buttons";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  const { locale, t } = await getDict();
  const providers = {
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  };

  return (
    <div className="starfield dark relative flex min-h-svh flex-col text-foreground">
      <header className="flex items-center justify-between p-5">
        <Brand />
        <div className="flex items-center gap-2">
          <LocaleToggle locale={locale} label={t.nav.language} />
          <ThemeToggle label={t.nav.theme} />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pb-20">
        <div className="w-full max-w-xl space-y-8">
          <div className="space-y-3 text-center">
            <p className="text-sm font-semibold tracking-[0.2em] text-primary uppercase">jot · agent</p>
            <h1 className="font-heading text-4xl font-bold sm:text-5xl">{t.tagline}</h1>
          </div>
          <Card className="mx-auto max-w-md border-border/80 bg-card/75 backdrop-blur">
            <CardHeader>
              <CardTitle className="font-heading">{t.login.title}</CardTitle>
              <CardDescription>{t.login.subtitle}</CardDescription>
            </CardHeader>
            <CardContent>
              <LoginButtons providers={providers} labels={t.login} />
            </CardContent>
          </Card>
          <p className="text-center text-sm text-muted-foreground">{t.login.footer}</p>
        </div>
      </main>
    </div>
  );
}
