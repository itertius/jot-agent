import Link from "next/link";
import { Brand } from "@/components/brand";

/** jot logo in the top bar (the only place the logo appears inside the app). */
export function HeaderBrand() {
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
