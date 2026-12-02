"use client";

import { CategoryIcon } from "@/components/category-icon";
import { useI18n } from "@/components/i18n-provider";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categoryLabel } from "@/lib/format";
import type { Category } from "@/server/categories";

const NONE = "__none__";

export function CategorySelect({
  categories,
  type,
  value,
  onChange,
  id,
  allowAll,
}: {
  categories: Category[];
  type?: "income" | "expense";
  value: string | null;
  onChange: (v: string | null) => void;
  id?: string;
  allowAll?: boolean;
}) {
  const { locale, t } = useI18n();
  const groups = (["expense", "income"] as const).filter((g) => !type || g === type);
  return (
    <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? null : v)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{allowAll ? t.common.all : t.common.uncategorized}</SelectItem>
        {groups.map((g) => (
          <SelectGroup key={g}>
            {!type && <SelectLabel>{g === "income" ? t.common.income : t.common.expense}</SelectLabel>}
            {categories
              .filter((c) => c.type === g && !c.archived)
              .map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <CategoryIcon icon={c.icon} color={c.color} className="size-5 [&_svg]:size-3" />
                  {categoryLabel(c, locale, c.name)}
                </SelectItem>
              ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
