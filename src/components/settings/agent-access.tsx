"use client";

import { Check, Copy, Fingerprint, KeyRound, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useI18n, usePrefs } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { formatDate } from "@/lib/format";

type Key = { id: string; name: string | null; start: string | null; createdAt: Date; lastRequest: Date | null };
type Passkey = { id: string; name: string | null; createdAt: Date | null };

function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check /> : <Copy />}
      {done ? t.common.copied : t.common.copy}
    </Button>
  );
}

export function ApiKeys({ keys, mcpUrl }: { keys: Key[]; mcpUrl: string }) {
  const { locale, t } = useI18n();
  const { timezone } = usePrefs();
  const router = useRouter();
  const [name, setName] = useState("hermes");
  const [created, setCreated] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const snippet = `mcp_servers:
  jot:
    url: ${mcpUrl}
    headers:
      Authorization: "Bearer \${JOT_API_KEY}"`;

  return (
    <div className="space-y-4">
      {created && (
        <Alert className="rounded-2xl border-primary/50">
          <KeyRound />
          <AlertTitle>{t.settings.keyCreated}</AlertTitle>
          <AlertDescription className="space-y-2">
            <code className="block overflow-x-auto rounded-lg bg-muted p-2 font-mono text-xs break-all text-foreground">
              {created}
            </code>
            <CopyButton text={created} />
          </AlertDescription>
        </Alert>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const { data, error } = await authClient.apiKey.create({ name: name.trim() || "agent" });
            if (error || !data) return void toast.error(error?.message ?? t.common.error);
            setCreated(data.key);
            router.refresh();
          });
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.settings.keyName} maxLength={32} />
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <KeyRound />}
          {t.settings.createKey}
        </Button>
      </form>
      {keys.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.settings.noKeys}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <KeyRound className="size-4 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{k.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="font-mono">{k.start}…</span> · {t.settings.lastUsed}:{" "}
                  {k.lastRequest ? formatDate(k.lastRequest, timezone, locale, true) : t.settings.never}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const { error } = await authClient.apiKey.delete({ keyId: k.id });
                    if (error) toast.error(error.message ?? t.common.error);
                    router.refresh();
                  })
                }
              >
                <Trash2 />
                {t.settings.revoke}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2">
        <p className="text-sm font-medium">{t.settings.mcpSnippet}</p>
        <pre className="overflow-x-auto rounded-xl border bg-muted/50 p-3 font-mono text-xs">{snippet}</pre>
        <CopyButton text={snippet} />
      </div>
    </div>
  );
}

export function Passkeys({ passkeys }: { passkeys: Passkey[] }) {
  const { locale, t } = useI18n();
  const { timezone } = usePrefs();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {passkeys.map((p) => (
          <li key={p.id} className="flex items-center gap-3 text-sm">
            <Fingerprint className="size-4 text-muted-foreground" />
            <span className="flex-1">{p.name ?? "Passkey"}</span>
            <span className="text-xs text-muted-foreground">
              {p.createdAt ? formatDate(p.createdAt, timezone, locale) : ""}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t.common.delete}
              onClick={() =>
                start(async () => {
                  await authClient.passkey.deletePasskey({ id: p.id });
                  router.refresh();
                })
              }
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await authClient.passkey.addPasskey();
            if (res?.error) toast.error(res.error.message ?? t.common.error);
            else {
              toast.success(t.settings.passkeyAdded);
              router.refresh();
            }
          })
        }
      >
        <Fingerprint />
        {t.settings.addPasskey}
      </Button>
    </div>
  );
}
