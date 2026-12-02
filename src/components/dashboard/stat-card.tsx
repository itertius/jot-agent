"use client";

import { ArrowDownLeft, ArrowUpRight, Scale } from "lucide-react";
import { useMoney } from "@/components/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Delta } from "./widgets";

export function StatCard({
  label,
  amount,
  prev,
  tone,
  invert,
}: {
  label: string;
  amount: number;
  prev: number;
  tone: "income" | "expense" | "net";
  invert?: boolean;
}) {
  const money = useMoney();
  const Icon = tone === "income" ? ArrowDownLeft : tone === "expense" ? ArrowUpRight : Scale;
  return (
    <Card className="gap-2">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon
          className={cn(
            "size-4",
            tone === "income" && "text-income",
            tone === "expense" && "text-expense",
            tone === "net" && "text-muted-foreground",
          )}
        />
      </CardHeader>
      <CardContent className="space-y-1">
        <p
          className={cn(
            "font-heading text-xl font-bold tabular-nums sm:text-2xl",
            tone === "net" && amount < 0 && "text-destructive",
          )}
        >
          {money(amount)}
        </p>
        <Delta curr={amount} prev={prev} invert={invert} />
      </CardContent>
    </Card>
  );
}
