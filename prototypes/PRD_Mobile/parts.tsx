import * as React from "react";
import { Camera, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@accel/ui/components/ui/sheet";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { Severity } from "@/types/detection";
import { SEVERITY_LABEL } from "./data";
import { useDevice } from "./DeviceFrame";

/* ──────────────────────────────────────────────────────────────────────────
   Page-local helpers for the mobile screens. They only arrange existing
   design-system components (Button, Sheet, StatusBadge) — no new primitives.
   ────────────────────────────────────────────────────────────────────────── */

/* ─── Header ───────────────────────────────────────────────────────────── */

/**
 * Large title (a tab's root screen) or a compact bar with a back button
 * (a pushed screen). Sticky, translucent, clear of the status bar.
 */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  backLabel = "Back",
  actions,
  large = !onBack,
}: {
  title: string;
  subtitle?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  actions?: React.ReactNode;
  large?: boolean;
}) {
  return (
    <header
      data-slot="mobile-screen-header"
      className="sticky top-0 z-[var(--z-sticky)] shrink-0 border-b border-border/60 bg-background/85 pt-[var(--safe-top)] backdrop-blur-xl"
    >
      {/* Compact bar: back button, inline title and actions. A large-title root screen without a back button skips it. */}
      {(!large || onBack) && (
        <div data-slot="mobile-screen-header-bar" className="flex h-11 items-center gap-1 px-2">
          {onBack ? (
            <Button variant="ghost" onClick={onBack} className="h-10 gap-0.5 px-1.5 text-md text-primary-ink">
              <ChevronLeft className="size-6" />
              {backLabel}
            </Button>
          ) : (
            <span data-slot="mobile-screen-header-spacer" className="w-2" />
          )}
          {!large && <h1 data-slot="mobile-screen-header-inline-title" className="min-w-0 flex-1 truncate text-center text-md font-semibold text-foreground">{title}</h1>}
          {large && <span data-slot="mobile-screen-header-fill" className="flex-1" />}
          <div data-slot="mobile-screen-header-actions" className="flex min-w-10 items-center justify-end gap-1">
            {!large && actions}
          </div>
        </div>
      )}
      {large && (
        /* Large title with its actions on the same row, centred on the title. */
        <div data-slot="mobile-screen-header-large" className="px-4 pt-3 pb-3">
          <div data-slot="mobile-screen-header-large-row" className="flex items-center gap-3">
            <h1 data-slot="mobile-screen-header-title" className="min-w-0 flex-1 truncate text-4xl font-bold tracking-tight text-foreground">{title}</h1>
            {actions && (
              <div data-slot="mobile-screen-header-large-actions" className="flex shrink-0 items-center gap-1">
                {actions}
              </div>
            )}
          </div>
          {subtitle && <div data-slot="mobile-screen-header-subtitle" className="mt-0.5 text-sm text-muted-foreground">{subtitle}</div>}
        </div>
      )}
    </header>
  );
}

/* ─── Severity ─────────────────────────────────────────────────────────── */

const SEVERITY_TONE = { critical: "critical", medium: "medium", low: "low" } as const;

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <StatusBadge tone={SEVERITY_TONE[severity]} dot>
      {SEVERITY_LABEL[severity]}
    </StatusBadge>
  );
}

const RING_STROKE: Record<Severity, string> = {
  critical: "stroke-severity-critical",
  medium: "stroke-severity-medium",
  low: "stroke-severity-low",
};

/** DIP risk score (0–100) as a small ring — readable at a glance on a lock-screen-sized card. */
export function ScoreRing({ score, severity, size = "md" }: { score: number; severity: Severity; size?: "md" | "lg" }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <span
      data-slot="mobile-score-ring"
      role="img"
      aria-label={`Risk score ${score} of 100`}
      className={cn("relative inline-flex shrink-0 items-center justify-center", size === "lg" ? "size-14" : "size-10")}
    >
      <svg viewBox="0 0 36 36" className="size-full -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3.5" className="stroke-muted" />
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} className={RING_STROKE[severity]} />
      </svg>
      <span data-slot="mobile-score-ring-value" className={cn("absolute font-bold tabular-nums text-foreground", size === "lg" ? "text-lg" : "text-sm")}>
        {score}
      </span>
    </span>
  );
}

/* ─── Media ────────────────────────────────────────────────────────────── */

/** A camera frame, or a dark placeholder when the frame hasn't been fetched from the NVR. */
export function MediaThumb({ src, alt, className, children }: { src?: string; alt: string; className?: string; children?: React.ReactNode }) {
  return (
    <span data-slot="mobile-media-thumb" className={cn("relative block overflow-hidden bg-media", className)}>
      {src ? (
        <img data-slot="mobile-media-thumb-image" src={src} alt={alt} className="size-full object-cover" />
      ) : (
        <span data-slot="mobile-media-thumb-empty" className="flex size-full items-center justify-center text-media-foreground/60" role="img" aria-label={`${alt} (no frame)`}>
          <Camera className="size-5" />
        </span>
      )}
      {children}
    </span>
  );
}

/* ─── Grouped list (settings, detail facts) ────────────────────────────── */

export function Group({ title, footer, children, className }: { title?: string; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section data-slot="mobile-group" className={cn("flex flex-col gap-1.5", className)}>
      {title && <h2 data-slot="mobile-group-title" className="px-4 text-2xs font-bold tracking-wider text-muted-foreground uppercase">{title}</h2>}
      <div data-slot="mobile-group-body" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {children}
      </div>
      {footer && <p data-slot="mobile-group-footer" className="px-4 text-xs text-muted-foreground">{footer}</p>}
    </section>
  );
}

export function Row({
  icon: Icon,
  label,
  detail,
  trailing,
  onClick,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  label: React.ReactNode;
  detail?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
}) {
  const body = (
    <>
      {Icon && (
        <span data-slot="mobile-row-icon" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-4" />
        </span>
      )}
      <span data-slot="mobile-row-text" className="flex min-w-0 flex-1 flex-col text-left">
        <span data-slot="mobile-row-label" className="text-md text-foreground">{label}</span>
        {detail && <span data-slot="mobile-row-detail" className="text-sm text-muted-foreground">{detail}</span>}
      </span>
      {trailing}
      {onClick && <ChevronRight className="size-4 shrink-0 text-muted-foreground/70" />}
    </>
  );
  if (onClick)
    return (
      /* Explicit bottom border: Button's own transparent border would otherwise hide the group's divider. */
      <Button variant="ghost" onClick={onClick} className="h-auto min-h-12 w-full justify-start gap-3 rounded-none border-x-0 border-t-0 border-b border-border px-4 py-2.5 font-normal whitespace-normal last:border-b-0">
        {body}
      </Button>
    );
  return (
    <div data-slot="mobile-row" className="flex min-h-12 items-center gap-3 px-4 py-2.5">
      {body}
    </div>
  );
}

/* ─── Sheet ────────────────────────────────────────────────────────────── */

/**
 * A bottom sheet on phones (thumb-reachable, with a grab handle) and a side
 * panel on tablets. Always inside the device screen.
 */
export function AppSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { container, layout } = useDevice();
  const compact = layout === "compact";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        container={container}
        side={compact ? "bottom" : "right"}
        showCloseButton={false}
        /* Focus the sheet, not its first field — on a phone that would throw the keyboard up over the form. */
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
        className={cn(
          "gap-0 bg-background",
          compact ? "max-h-[92%] rounded-t-3xl border-border pb-[var(--safe-bottom)]" : "w-[440px] max-w-[85%] pt-[var(--safe-top)] sm:max-w-none"
        )}
      >
        {compact && <div data-slot="mobile-sheet-handle" aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/40" />}
        <SheetHeader className="flex-row items-start gap-2 px-5 pt-3 pb-2">
          <div data-slot="mobile-sheet-heading" className="flex min-w-0 flex-1 flex-col gap-1">
            <SheetTitle className="text-lg">{title}</SheetTitle>
            {description ? <SheetDescription>{description}</SheetDescription> : <SheetDescription className="sr-only">{title}</SheetDescription>}
          </div>
          {!compact && (
            <SheetClose asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Close" className="-mr-2 rounded-full">
                <X className="size-5" />
              </Button>
            </SheetClose>
          )}
        </SheetHeader>
        <div data-slot="mobile-sheet-body" className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {children}
        </div>
        {footer && <SheetFooter className="border-t border-border px-5 py-3">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

/** Full-width, thumb-sized primary button for sheet footers and action bars. */
export const BIG = "h-12 rounded-xl text-md font-semibold";
