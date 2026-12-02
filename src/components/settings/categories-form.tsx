"use client";

import { Archive, Loader2, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createCategoryAction, updateCategoryAction } from "@/app/actions/app";
import { CategoryIcon } from "@/components/category-icon";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Category } from "@/server/categories";

export function CategoriesForm({ categories }: { categories: Category[] }) {
  const { t } = useI18n();
  return (
    <Tabs defaultValue="expense">
      <TabsList className="rounded-full">
        <TabsTrigger value="expense" className="rounded-full">
          {t.common.expense}
        </TabsTrigger>
        <TabsTrigger value="income" className="rounded-full">
          {t.common.income}
        </TabsTrigger>
      </TabsList>
      {(["expense", "income"] as const).map((type) => (
        <TabsContent key={type} value={type} className="space-y-3 pt-2">
          <ul className="divide-y">
            {categories
              .filter((c) => c.type === type && !c.archived)
              .map((c) => (
                <CategoryRow key={c.id} c={c} />
              ))}
          </ul>
          <AddCategory type={type} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function CategoryRow({ c }: { c: Category }) {
  const { t } = useI18n();
  const [name, setName] = useState(c.name);
  const [nameTh, setNameTh] = useState(c.nameTh ?? "");
  const [pending, start] = useTransition();
  const dirty = name !== c.name || nameTh !== (c.nameTh ?? "");
  const save = (patch: { name?: string; nameTh?: string | null; archived?: boolean }) =>
    start(async () => {
      const res = await updateCategoryAction(c.id, patch);
      if (res.ok) toast.success(t.common.saved);
      else toast.error(res.error);
    });
  return (
    <li className="flex items-center gap-2 py-2">
      <CategoryIcon icon={c.icon} color={c.color} />
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="h-8"
        aria-label={t.settings.categoryName}
      />
      <Input
        value={nameTh}
        onChange={(e) => setNameTh(e.target.value)}
        className="h-8"
        aria-label={t.settings.categoryNameTh}
        placeholder={t.settings.categoryNameTh}
      />
      {dirty && (
        <Button size="sm" disabled={pending} onClick={() => save({ name, nameTh: nameTh || null })}>
          {t.common.save}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t.settings.archive}
        disabled={pending}
        onClick={() => save({ archived: true })}
      >
        <Archive />
      </Button>
    </li>
  );
}

function AddCategory({ type }: { type: "income" | "expense" }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        start(async () => {
          const res = await createCategoryAction({ name, type });
          if (res.ok) {
            setName("");
            toast.success(t.common.saved);
          } else toast.error(res.error);
        });
      }}
    >
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t.settings.categoryName}
        maxLength={40}
      />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Plus />}
        {t.settings.categoryAdd}
      </Button>
    </form>
  );
}
