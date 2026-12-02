"use client";

import { Loader2, Mail, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateSettingsAction } from "@/app/actions/app";
import { setLocale } from "@/app/actions/locale";
import { sendTestEmailAction } from "@/app/actions/notify";
import { useI18n } from "@/components/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Settings } from "@/server/settings";

const TIMEZONES = [
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Hong_Kong",
  "Asia/Kolkata",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];
const CURRENCIES = ["THB", "USD", "EUR", "JPY", "SGD", "GBP", "CNY", "KRW", "AUD"];

export function GeneralForm({ settings }: { settings: Settings }) {
  const { locale, t } = useI18n();
  const [pending, start] = useTransition();
  const save = (patch: Parameters<typeof updateSettingsAction>[0]) =>
    start(async () => {
      const res = await updateSettingsAction(patch);
      if (res.ok) toast.success(t.common.saved);
      else toast.error(res.error);
    });

  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-3">
      <Field>
        <FieldLabel>{t.settings.language}</FieldLabel>
        <Select value={locale} onValueChange={(v) => start(() => setLocale(v))}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="th">ภาษาไทย</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel>{t.settings.timezone}</FieldLabel>
        <Select value={settings.timezone} onValueChange={(v) => save({ timezone: v })} disabled={pending}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from(new Set([settings.timezone, ...TIMEZONES])).map((tz) => (
              <SelectItem key={tz} value={tz}>
                {tz}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel>{t.settings.currency}</FieldLabel>
        <Select value={settings.currency} onValueChange={(v) => save({ currency: v })} disabled={pending}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from(new Set([settings.currency, ...CURRENCIES])).map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </FieldGroup>
  );
}

export function AliasesForm({ aliases }: { aliases: string[] }) {
  const { t } = useI18n();
  const [list, setList] = useState(aliases);
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();
  const persist = (next: string[]) =>
    start(async () => {
      const res = await updateSettingsAction({ aliases: next });
      if (res.ok) {
        setList(next);
        toast.success(t.common.saved);
      } else toast.error(res.error);
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {list.map((a) => (
          <Badge key={a} variant="secondary" className="gap-1 rounded-full py-1 pr-1 pl-3 text-sm">
            {a}
            <button
              type="button"
              className="rounded-full p-0.5 hover:bg-foreground/10"
              aria-label={`Remove ${a}`}
              onClick={() => persist(list.filter((x) => x !== a))}
            >
              <X className="size-3.5" />
            </button>
          </Badge>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = value.trim();
          if (v.length < 2 || list.includes(v)) return;
          persist([...list, v]);
          setValue("");
        }}
      >
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="นาย สมชาย ใจดี / x1234"
          maxLength={80}
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Plus />}
          {t.settings.aliasAdd}
        </Button>
      </form>
    </div>
  );
}

export function EmailForm({ settings }: { settings: Settings }) {
  const { t } = useI18n();
  const [s, setS] = useState(settings);
  const [pending, start] = useTransition();
  type EmailPatch = Partial<
    Pick<
      Settings,
      "digestEnabled" | "digestHour" | "digestSendEmpty" | "weeklyEnabled" | "monthlyEnabled" | "budgetAlerts"
    >
  >;
  const save = (patch: EmailPatch) => {
    setS((x) => ({ ...x, ...patch }));
    start(async () => {
      const res = await updateSettingsAction(patch);
      if (!res.ok) toast.error(res.error);
    });
  };
  const row = (
    label: string,
    key: "digestEnabled" | "digestSendEmpty" | "weeklyEnabled" | "monthlyEnabled" | "budgetAlerts",
    disabled = false,
  ) => (
    <label className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className={disabled ? "text-muted-foreground" : undefined}>{label}</span>
      <Switch checked={s[key]} disabled={disabled} onCheckedChange={(v) => save({ [key]: v })} />
    </label>
  );

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-4 py-2 text-sm">
        <span>{t.settings.digest}</span>
        <div className="flex items-center gap-3">
          <Select
            value={String(s.digestHour)}
            onValueChange={(v) => save({ digestHour: Number(v) })}
            disabled={!s.digestEnabled}
          >
            <SelectTrigger className="h-8 w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 24 }, (_, h) => (
                <SelectItem key={h} value={String(h)}>{`${String(h).padStart(2, "0")}:00`}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Switch checked={s.digestEnabled} onCheckedChange={(v) => save({ digestEnabled: v })} />
        </div>
      </div>
      {row(t.settings.digestEmpty, "digestSendEmpty", !s.digestEnabled)}
      {row(t.settings.weekly, "weeklyEnabled")}
      {row(t.settings.monthly, "monthlyEnabled")}
      {row(t.settings.budgetAlerts, "budgetAlerts")}
      <div className="pt-3">
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await sendTestEmailAction();
              if (res.ok) toast.success(t.settings.testSent);
              else toast.error(res.error);
            })
          }
        >
          <Mail />
          {t.settings.sendTest}
        </Button>
      </div>
      <FieldDescription className="sr-only">{t.settings.email}</FieldDescription>
    </div>
  );
}
