import * as React from "react";
import { Calendar, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, MapPin, Search, Sparkles, X } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@accel/ui/components/ui/sheet";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { DetectionEvent, Severity } from "@/types/detection";
import { eventImage } from "@/mocks/detectionImages";
import { parseEventText } from "@/pages/detection-feed/shared-utils";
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
            <h1 data-slot="mobile-screen-header-title" className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight text-foreground">{title}</h1>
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
      {title && <h2 data-slot="mobile-group-title" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">{title}</h2>}
      <div data-slot="mobile-group-body" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {children}
      </div>
      {footer && <p data-slot="mobile-group-footer" className="text-xs text-muted-foreground">{footer}</p>}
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
  animated = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** false: the sheet appears in place instead of sliding in (the alerts Filters sheet). */
  animated?: boolean;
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
          !animated && "data-[state=open]:animate-none! data-[state=closed]:animate-none!",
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

/* ─── Dropdown with search ─────────────────────────────────────────────── */

export interface PickOption {
  value: string;
  label: string;
  /** Right-aligned mono hint, e.g. a user ID. */
  hint?: string;
  description?: string;
  /** Leading avatar letter. */
  avatar?: string;
}

/**
 * The web form's dropdown, for a phone: a full-width trigger that opens a
 * list right under it (inside the sheet, so it scrolls with the form), with a
 * search field on top when `searchable`. Picking an option closes it.
 */
export function PickDropdown({
  id,
  value,
  options,
  onChange,
  searchable = false,
  searchPlaceholder = "Search…",
  ariaLabel,
}: {
  id?: string;
  value: string;
  options: PickOption[];
  onChange: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const picked = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => [o.label, o.hint, o.description].some((t) => t?.toLowerCase().includes(q))) : options;
  const listId = id ? `${id}-list` : undefined;
  return (
    <div data-slot="mobile-pick-dropdown" className="flex flex-col gap-2">
      <Button
        id={id}
        type="button"
        variant="outline"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => { setOpen((o) => !o); setQuery(""); }}
        className="h-12 w-full justify-between gap-2 rounded-xl px-3.5 text-md font-normal"
      >
        <span data-slot="mobile-pick-dropdown-value" className="flex min-w-0 items-center gap-2.5">
          {picked?.avatar && (
            <span data-slot="mobile-pick-dropdown-avatar" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">{picked.avatar}</span>
          )}
          <span data-slot="mobile-pick-dropdown-label" className="truncate">{picked?.label ?? "Choose…"}</span>
        </span>
        <ChevronDown data-slot="mobile-pick-dropdown-icon" className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--duration-fast)]", open && "rotate-180")} />
      </Button>
      {open && (
        <div data-slot="mobile-pick-dropdown-panel" id={listId} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2 shadow-floating">
          {searchable && (
            <div data-slot="mobile-pick-dropdown-search" className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-11 rounded-lg pl-9 text-md"
              />
            </div>
          )}
          <div data-slot="mobile-pick-dropdown-options" role="listbox" aria-label={ariaLabel} className="flex max-h-60 flex-col gap-0.5 overflow-y-auto">
            {shown.length === 0 ? (
              <p data-slot="mobile-pick-dropdown-empty" className="px-3 py-4 text-center text-sm text-muted-foreground">No matches for “{query}”.</p>
            ) : (
              shown.map((o) => {
                const on = o.value === value;
                return (
                  <ItemButton
                    key={o.value}
                    role="option"
                    aria-selected={on}
                    selected={on}
                    onClick={() => { onChange(o.value); setOpen(false); setQuery(""); }}
                    className="min-h-12 gap-2.5 rounded-lg px-2.5"
                  >
                    {o.avatar && (
                      <span data-slot="mobile-pick-dropdown-option-avatar" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">{o.avatar}</span>
                    )}
                    <span data-slot="mobile-pick-dropdown-option-body" className="min-w-0 flex-1">
                      <span data-slot="mobile-pick-dropdown-option-label" className={cn("block truncate text-md", on ? "text-primary-ink" : "text-foreground")}>{o.label}</span>
                      {o.description && <span data-slot="mobile-pick-dropdown-option-description" className="block text-sm text-muted-foreground">{o.description}</span>}
                    </span>
                    {o.hint && <span data-slot="mobile-pick-dropdown-option-hint" className="shrink-0 font-mono text-xs text-muted-foreground">{o.hint}</span>}
                    {on && <Check className="size-4 shrink-0 text-primary-ink" />}
                  </ItemButton>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The web feed's multi-select FilterDropdown, for a phone: a full-width trigger
 * ("All areas", one name, or "3 selected") that opens a checklist right under it,
 * with a search field once the list is long. Ticking keeps it open.
 */
export function MultiPickDropdown({
  id,
  label,
  placeholder,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  const summary = value.length === 0 ? placeholder : value.length === 1 ? (options.find((o) => o.value === value[0])?.label ?? placeholder) : `${value.length} selected`;
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div data-slot="mobile-multi-pick" className="flex flex-col gap-2">
      <p data-slot="mobile-multi-pick-label" id={`${id}-label`} className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">{label}</p>
      <Button
        id={id}
        type="button"
        variant="outline"
        aria-labelledby={`${id}-label ${id}`}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => { setOpen((o) => !o); setQuery(""); }}
        className={cn("h-12 w-full justify-between gap-2 rounded-xl px-3.5 text-md font-normal", value.length > 0 && "border-primary/40 bg-primary/10")}
      >
        <span data-slot="mobile-multi-pick-value" className={cn("truncate", value.length > 0 ? "text-primary-ink" : "text-muted-foreground")}>{summary}</span>
        <ChevronDown data-slot="mobile-multi-pick-icon" className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--duration-fast)]", open && "rotate-180")} />
      </Button>
      {open && (
        <div data-slot="mobile-multi-pick-panel" id={`${id}-list`} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2 shadow-floating">
          {options.length > 5 && (
            <div data-slot="mobile-multi-pick-search" className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${label.toLowerCase()}…`} aria-label={`Search ${label.toLowerCase()}`} className="h-11 rounded-lg pl-9 text-md" />
            </div>
          )}
          <div data-slot="mobile-multi-pick-options" role="listbox" aria-multiselectable aria-label={label} className="flex max-h-60 flex-col gap-0.5 overflow-y-auto">
            {shown.length === 0 ? (
              <p data-slot="mobile-multi-pick-empty" className="px-3 py-4 text-center text-sm text-muted-foreground">No matches for “{query}”.</p>
            ) : (
              shown.map((o) => {
                const on = value.includes(o.value);
                return (
                  <ItemButton key={o.value} role="option" aria-selected={on} selected={on} onClick={() => toggle(o.value)} className="min-h-12 gap-3 rounded-lg px-2.5">
                    <span data-slot="mobile-multi-pick-check" aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border", on ? "border-primary bg-primary-fill text-primary-foreground" : "border-input")}>
                      {on && <Check className="size-3.5" />}
                    </span>
                    <span data-slot="mobile-multi-pick-option-label" className={cn("min-w-0 flex-1 truncate text-md", on ? "text-primary-ink" : "text-foreground")}>{o.label}</span>
                  </ItemButton>
                );
              })
            )}
          </div>
          {value.length > 0 && (
            <Button data-slot="mobile-multi-pick-clear" variant="ghost" onClick={() => onChange([])} className="h-10 rounded-lg text-sm text-muted-foreground">Clear selection</Button>
          )}
        </div>
      )}
    </div>
  );
}

/** One detection, opened from a feed-style detection card: the frame, severity, model, summary, place and the AI's reasoning. */
export function DetectionSheet({ event, onClose }: { event: DetectionEvent | null; onClose: () => void }) {
  return (
    <AppSheet open={!!event} onOpenChange={(o) => !o && onClose()} title={event?.typeLabel ?? "Detection"} description={event ? `${event.id} · ${event.camera} · ${event.time.slice(0, 5)}` : undefined}>
      {event && (
        <div data-slot="mobile-detection-sheet" className="flex flex-col gap-4">
          <MediaThumb src={eventImage(event.id)} alt={`${event.camera} at ${event.time} — ${event.typeLabel}`} className="aspect-video w-full rounded-xl" />
          <div data-slot="mobile-detection-sheet-tags" className="flex flex-wrap items-center gap-1.5">
            <SeverityBadge severity={event.severity} />
            <span data-slot="mobile-detection-sheet-model" className="inline-flex items-center gap-1 rounded border border-violet/20 bg-violet/15 px-1.5 py-px font-mono text-xs text-muted-foreground">
              <span data-slot="mobile-detection-sheet-model-dot" className="size-1.5 rounded-full bg-violet" />
              {event.model}
            </span>
          </div>
          <p data-slot="mobile-detection-sheet-summary" className="text-md leading-relaxed text-foreground">{parseEventText(event.summary)}</p>
          <p data-slot="mobile-detection-sheet-place" className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-4" />{event.areaDisplay} · {event.siteDisplay}</p>
          <div data-slot="mobile-detection-sheet-reasoning" className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5">
            <span data-slot="mobile-detection-sheet-reasoning-label" className="flex items-center gap-1.5 text-2xs font-bold tracking-wider text-muted-foreground uppercase"><Sparkles className="size-3.5 text-violet" /> AI reasoning</span>
            <p data-slot="mobile-detection-sheet-reasoning-text" className="text-sm leading-relaxed text-foreground">{event.vlmReasoning}</p>
          </div>
        </div>
      )}
    </AppSheet>
  );
}

/**
 * A detection as a list card — the same shape as the Alerts list card (ID + severity,
 * title, subject, where, then date · time and the model), no thumbnail. Tap opens it.
 */
export function DetectionRow({ event: e, onOpen }: { event: DetectionEvent; onOpen: () => void }) {
  const subject = [e.personId, e.assetId, e.vehicleId].filter(Boolean).join(" · ");
  return (
    <ItemButton variant="outline" onClick={onOpen} aria-label={`${e.typeLabel}, ${e.time.slice(0, 5)} — view details`} className="flex-col items-stretch gap-2 rounded-2xl p-3.5 active:scale-[0.99]">
      <span data-slot="mobile-detection-row-top" className="flex items-center justify-between gap-2">
        <span data-slot="mobile-detection-row-id" className="truncate font-mono text-xs font-semibold text-muted-foreground">{e.id}</span>
        <SeverityBadge severity={e.severity} />
      </span>
      <span data-slot="mobile-detection-row-detection" className="flex min-w-0 flex-col gap-0.5">
        <span data-slot="mobile-detection-row-title" className="line-clamp-2 block text-md leading-snug font-semibold text-foreground">{e.typeLabel}</span>
        {subject && <span data-slot="mobile-detection-row-subject" className="block truncate font-mono text-xs text-muted-foreground">{subject}</span>}
      </span>
      <span data-slot="mobile-detection-row-where" className="flex min-w-0 items-start gap-1.5 text-sm">
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span data-slot="mobile-detection-row-where-text" className="min-w-0 truncate">
          <span data-slot="mobile-detection-row-camera" className="text-foreground">{e.camera}</span>
          <span data-slot="mobile-detection-row-place" className="text-muted-foreground"> · {e.areaDisplay} · {e.siteDisplay}</span>
        </span>
      </span>
      <span data-slot="mobile-detection-row-footer" className="flex items-center gap-3 border-t border-border pt-2.5 text-xs text-muted-foreground tabular-nums">
        <span data-slot="mobile-detection-row-date" className="inline-flex items-center gap-1.5"><Calendar className="size-3 shrink-0" aria-hidden /> {e.dateDisplay}</span>
        <span data-slot="mobile-detection-row-time" className="inline-flex items-center gap-1.5"><Clock className="size-3 shrink-0" aria-hidden /> {e.time.slice(0, 5)}</span>
        <span data-slot="mobile-detection-row-model" className="ml-auto inline-flex min-w-0 items-center gap-1 truncate rounded border border-violet/20 bg-violet/15 px-1.5 py-px font-mono text-2xs text-muted-foreground">
          <span data-slot="mobile-detection-row-model-dot" className="size-1.5 shrink-0 rounded-full bg-violet" />
          <span data-slot="mobile-detection-row-model-name" className="truncate">{e.model}</span>
        </span>
      </span>
    </ItemButton>
  );
}

export interface MenuGroup {
  label?: string;
  items: { icon: React.ComponentType<{ className?: string }>; label: string; onSelect: () => void; danger?: boolean; disabled?: boolean }[];
}

/**
 * The desktop "Update Case ▾" popover, kept inside the device screen: the trigger
 * opens a compact menu just above it (group labels, icon rows, a divider between
 * groups). Tapping outside or pressing Escape closes it.
 */
export function UpdateCaseMenu({ groups, disabled, className }: { groups: MenuGroup[]; disabled?: boolean; className?: string }) {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div data-slot="mobile-update-case-menu" className={cn("relative", className)}>
      {open && <div data-slot="mobile-update-case-menu-backdrop" aria-hidden className="fixed inset-0 z-[var(--z-overlay)]" onClick={() => setOpen(false)} />}
      <Button disabled={disabled} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(BIG, "w-full")}>
        Update Case <ChevronDown className={cn("size-5 transition-transform duration-[var(--duration-fast)]", open && "rotate-180")} />
      </Button>
      {open && (
        <div data-slot="mobile-update-case-menu-panel" role="menu" aria-label="Update Case" className="absolute bottom-full left-0 z-[var(--z-popover)] mb-2 w-60 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-floating">
          {groups.map((g, gi) => (
            <div key={g.label ?? gi} data-slot="mobile-update-case-menu-group">
              {gi > 0 && <div data-slot="mobile-update-case-menu-divider" className="my-1.5 border-t border-border" />}
              {g.label && <div data-slot="mobile-update-case-menu-label" className="mb-1 px-2 py-1 text-2xs font-semibold tracking-wider text-muted-foreground uppercase">{g.label}</div>}
              {g.items.map(({ icon: Icon, label, onSelect, danger, disabled: off }) => (
                <ItemButton
                  key={label}
                  role="menuitem"
                  disabled={off}
                  onClick={() => { setOpen(false); onSelect(); }}
                  className={cn("min-h-11 gap-2.5 rounded-md px-2 text-md", danger ? "text-destructive" : "text-foreground")}
                >
                  <Icon className="size-4 shrink-0" />
                  {label}
                </ItemButton>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The round search button in a list screen's header. */
export function HeaderSearchButton({ open, active, label, onToggle }: { open: boolean; active: boolean; label: string; onToggle: () => void }) {
  return (
    <Button variant={open || active ? "secondary" : "outline"} size="icon-lg" onClick={onToggle} aria-label={label} aria-expanded={open} className="size-9 rounded-full">
      <Search className="size-4" />
    </Button>
  );
}

/** The search field that drops in under a list screen's header. */
export function SearchRow({ slot, value, onChange, placeholder, label, onCancel }: { slot: string; value: string; onChange: (v: string) => void; placeholder: string; label: string; onCancel: () => void }) {
  return (
    <div data-slot={slot} className="flex shrink-0 items-center gap-2 px-4 pt-3">
      <div data-slot={`${slot}-field`} className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input autoFocus enterKeyHint="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className="h-10 rounded-full pr-9 pl-10 text-md" />
        {value && (
          <Button variant="ghost" size="icon-sm" onClick={() => onChange("")} aria-label="Clear search" className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full">
            <X className="size-4" />
          </Button>
        )}
      </div>
      <Button variant="ghost" onClick={onCancel} className="h-10 px-2 text-md text-primary-ink">Cancel</Button>
    </div>
  );
}
