import { cn } from "@/lib/utils";

/** "jot" monogram inside an orbit with one satellite, adapted from the portfolio's WK mark. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <circle cx="16" cy="16" r="13.5" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
      <path
        d="M5.2 22.5A13.5 13.5 0 0 1 9 6.8"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="9" cy="6.8" r="2.1" fill="var(--primary)" />
      <text
        x="16"
        y="20.2"
        textAnchor="middle"
        fontFamily="var(--font-heading)"
        fontSize="10"
        fontWeight="700"
        fill="currentColor"
      >
        J
      </text>
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 font-heading text-lg font-bold tracking-tight", className)}>
      <BrandMark />
      <span>jot</span>
    </span>
  );
}
