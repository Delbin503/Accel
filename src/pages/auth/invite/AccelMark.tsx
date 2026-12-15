import { cn } from "@accel/ui/lib/utils";
import { ACCEL_LOCKUP_VIEWBOX, ACCEL_MARK_PATHS, ACCEL_WORDMARK_PATHS } from "@/lib/accelLogo";

/* The Accel logo lockup (orange mark + wordmark) for the auth and onboarding
   screens — the same artwork as the sidebar logo (components/app/AppSidebar).
   The wordmark takes the foreground token, so it reads in light and dark. */

const HEIGHTS = { sm: "h-7", md: "h-9", lg: "h-12" } as const;

/** Accel brand logo. `sm` for top bars, `md` for page headers, `lg` above a sign-in title. */
export function AccelMark({ size = "md", className }: { size?: keyof typeof HEIGHTS; className?: string }) {
  return (
    <svg
      data-slot="accel-mark"
      viewBox={ACCEL_LOCKUP_VIEWBOX}
      role="img"
      aria-label="Accel"
      className={cn("w-auto shrink-0", HEIGHTS[size], className)}
    >
      {/* --brand-mark is the logo file's exact orange. */}
      <g data-slot="accel-mark-logo" className="fill-brand-mark">
        {ACCEL_MARK_PATHS.map((d) => <path key={d} d={d} />)}
      </g>
      <g data-slot="accel-mark-wordmark" className="fill-foreground">
        {ACCEL_WORDMARK_PATHS.map((d) => <path key={d} d={d} />)}
      </g>
    </svg>
  );
}
