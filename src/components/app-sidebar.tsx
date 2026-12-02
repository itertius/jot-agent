"use client";

import { ArrowLeftRight, LayoutDashboard, PiggyBank, ReceiptText, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/brand";
import { useI18n } from "@/components/i18n-provider";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { UserMenu } from "./user-menu";

export function AppSidebar({
  user,
  reviewCount,
}: {
  user: { name: string; email: string; image?: string | null };
  reviewCount: number;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const items = [
    { href: "/", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/transactions", label: t.nav.transactions, icon: ArrowLeftRight, badge: reviewCount },
    { href: "/slips", label: t.nav.slips, icon: ReceiptText },
    { href: "/budgets", label: t.nav.budgets, icon: PiggyBank },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ];

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <Link href="/" className="px-1 py-1.5" onClick={() => setOpenMobile(false)}>
          <Brand className="group-data-[collapsible=icon]:[&>span]:hidden" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.label}
                      className="data-[active=true]:text-primary"
                    >
                      <Link href={item.href} onClick={() => setOpenMobile(false)}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                    {item.badge ? (
                      <SidebarMenuBadge className="rounded-full bg-review/20 text-review">
                        {item.badge}
                      </SidebarMenuBadge>
                    ) : null}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
