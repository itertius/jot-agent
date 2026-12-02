"use client";

import Link from "next/link";
import { Brand } from "@/components/brand";
import { useSidebar } from "@/components/ui/sidebar";

/** Logo in the top bar: always on mobile, and on desktop only when the sidebar (which has its own logo) is collapsed. */
export function HeaderBrand() {
  const { isMobile, state } = useSidebar();
  if (!isMobile && state === "expanded") return null;
  return (
    <Link
      href="/"
      aria-label="jot home"
      className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Brand className="text-base [&>svg]:size-7" />
    </Link>
  );
}
