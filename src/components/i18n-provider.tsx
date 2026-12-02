"use client";

import { createContext, use } from "react";
import { DICTS, type Locale } from "@/lib/i18n";

const LocaleContext = createContext<Locale>("en");

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useI18n() {
  const locale = use(LocaleContext);
  return { locale, t: DICTS[locale] };
}

const UserPrefsContext = createContext<{ currency: string; timezone: string }>({
  currency: "THB",
  timezone: "Asia/Bangkok",
});

export function PrefsProvider({
  value,
  children,
}: {
  value: { currency: string; timezone: string };
  children: React.ReactNode;
}) {
  return <UserPrefsContext value={value}>{children}</UserPrefsContext>;
}

export function usePrefs() {
  return use(UserPrefsContext);
}
