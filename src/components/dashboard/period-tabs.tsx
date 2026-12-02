"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { useI18n } from "@/components/i18n-provider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function PeriodTabs({ value }: { value: "week" | "month" | "year" | "day" }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  return (
    <Tabs
      value={value}
      onValueChange={(v) => start(() => router.push(`${pathname}?period=${v}`))}
      className={pending ? "opacity-70" : undefined}
    >
      <TabsList className="rounded-full">
        <TabsTrigger value="week" className="rounded-full">
          {t.common.week}
        </TabsTrigger>
        <TabsTrigger value="month" className="rounded-full">
          {t.common.month}
        </TabsTrigger>
        <TabsTrigger value="year" className="rounded-full">
          {t.common.year}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
