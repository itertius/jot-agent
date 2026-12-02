import { desc, eq } from "drizzle-orm";
import { ApiKeys, Passkeys } from "@/components/settings/agent-access";
import { CategoriesForm } from "@/components/settings/categories-form";
import { AliasesForm, EmailForm, GeneralForm } from "@/components/settings/preferences-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db";
import { apikey, passkey } from "@/db/schema";
import { appUrl } from "@/lib/config";
import { getDict } from "@/lib/locale";
import { requireUser } from "@/lib/session";
import { listCategories } from "@/server/categories";
import { getSettings } from "@/server/settings";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [{ t }, settings, categories, keys, passkeys] = await Promise.all([
    getDict(),
    getSettings(user.id),
    listCategories(user.id),
    db
      .select({
        id: apikey.id,
        name: apikey.name,
        start: apikey.start,
        createdAt: apikey.createdAt,
        lastRequest: apikey.lastRequest,
      })
      .from(apikey)
      .where(eq(apikey.referenceId, user.id))
      .orderBy(desc(apikey.createdAt)),
    db
      .select({ id: passkey.id, name: passkey.name, createdAt: passkey.createdAt })
      .from(passkey)
      .where(eq(passkey.userId, user.id)),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-3xl font-bold">{t.settings.title}</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-heading">{t.settings.profile}</CardTitle>
            <CardDescription>{user.email}</CardDescription>
          </CardHeader>
          <CardContent>
            <GeneralForm settings={settings} />
          </CardContent>
        </Card>
        <Card id="aliases">
          <CardHeader>
            <CardTitle className="font-heading">{t.settings.aliases}</CardTitle>
            <CardDescription>{t.settings.aliasesHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <AliasesForm aliases={settings.aliases} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-heading">{t.settings.email}</CardTitle>
            <CardDescription>{t.settings.emailHint(user.email)}</CardDescription>
          </CardHeader>
          <CardContent>
            <EmailForm settings={settings} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-heading">{t.settings.categories}</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoriesForm categories={categories} />
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card id="api-keys">
            <CardHeader>
              <CardTitle className="font-heading">{t.settings.apiKeys}</CardTitle>
              <CardDescription>{t.settings.apiKeysHint}</CardDescription>
            </CardHeader>
            <CardContent>
              <ApiKeys keys={keys} mcpUrl={`${appUrl}/api/mcp`} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">{t.settings.passkeys}</CardTitle>
            </CardHeader>
            <CardContent>
              <Passkeys passkeys={passkeys} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
