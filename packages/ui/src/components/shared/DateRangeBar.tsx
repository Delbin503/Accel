import * as React from "react";
import { Calendar } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";

export interface DateRangePreset {
  /** Stable identifier the parent uses to drive its filter state. */
  key: string;
  /** Pill label shown to the user. */
  label: string;
}

/* Pill style — single source of truth for the date filter look. */
const PILL_BASE =
  "rounded-full border px-3 py-1 text-sm font-semibold transition-colors";
const PILL_ACTIVE = "border-primary bg-primary/10 text-primary-ink";
const PILL_INACTIVE =
  "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground";

export interface DateRangeBarProps {
  /** Preset pills to render (e.g. Today / Yesterday / This Week / This Month). */
  presets: DateRangePreset[];
  /** Currently active preset key. Compared against `presets[].key` and `customKey`. */
  active: string;
  /** Called when the user picks a preset. */
  onSelect: (key: string) => void;

  /** Render the "Custom" popover trigger. Default `true`. */
  showCustom?: boolean;
  /** Key that means "custom" — defaults to `"custom"`. */
  customKey?: string;
  /** Label for the custom pill. Default `"Custom Date"`. */
  customLabel?: string;
  /** Controlled from-date for the custom popover (ISO `YYYY-MM-DD`). */
  customFrom?: string;
  /** Controlled to-date for the custom popover. Empty shows the latest date (today by default). */
  customTo?: string;
  /** Fired whenever the user edits either custom input. */
  onCustomChange?: (from: string, to: string) => void;
  /** Fired when the user presses Apply inside the custom popover. */
  onCustomApply?: (from: string, to: string) => void;
  /** Fired when the user presses Reset inside the custom popover. */
  onCustomReset?: () => void;
  /** Latest date the custom range can reach (ISO `YYYY-MM-DD`). Default: today.
      Accel: a range into the future has nothing to show, so it can't be picked. */
  maxDate?: string;

  /** Optional content rendered on the right (e.g. "Showing Today · 5 events"). */
  showingLabel?: React.ReactNode;
  /** Optional Clear link rendered far right. */
  onClear?: () => void;

  /** Override the leading label. Default "Date Range". */
  label?: string;

  className?: string;
}

/**
 * Canonical date range filter bar used across every module.
 *
 * Visual contract:
 *   - Card-like container: `rounded-xl border bg-card`
 *   - Leading uppercase "Date Range" label with calendar icon
 *   - rounded-full pills, light-orange active state
 *   - Optional Custom Date pill that opens a from/to popover
 *   - Optional "Showing X" indicator on the right
 *   - Optional Clear link
 */
export function DateRangeBar({
  presets,
  active,
  onSelect,
  showCustom = true,
  customKey = "custom",
  customLabel = "Custom Date",
  customFrom = "",
  customTo = "",
  onCustomChange,
  onCustomApply,
  onCustomReset,
  showingLabel,
  onClear,
  label = "Date Range",
  maxDate,
  className,
}: DateRangeBarProps) {
  const latest = maxDate ?? isoToday();
  /* Typed dates past the latest one snap back to it (the picker already stops there). */
  const clamp = (v: string) => (v && v > latest ? latest : v);
  const fieldId = React.useId();
  const [customOpen, setCustomOpen] = React.useState(false);
  const [localFrom, setLocalFrom] = React.useState(customFrom);
  /* Accel: "To" always starts on today (or maxDate), so a range only needs its start picked. */
  const [localTo, setLocalTo] = React.useState(customTo || latest);

  // Re-sync the local drafts when the controlled values change (adjusted
  // during render rather than in an effect).
  const [prevCustomFrom, setPrevCustomFrom] = React.useState(customFrom);
  if (customFrom !== prevCustomFrom) {
    setPrevCustomFrom(customFrom);
    setLocalFrom(customFrom);
  }
  const [prevCustomTo, setPrevCustomTo] = React.useState(customTo);
  if (customTo !== prevCustomTo) {
    setPrevCustomTo(customTo);
    setLocalTo(customTo || latest);
  }

  const customActive = active === customKey;

  return (
    <div
      data-slot="date-range-bar"
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5",
        className
      )}
    >
      <span data-slot="date-range-bar-label" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Calendar className="size-3.5" />
        {label}
      </span>

      {presets.map((p) => {
        const isActive = active === p.key;
        return (
          <button
            data-slot="date-range-bar-preset"
            key={p.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(p.key)}
            className={cn(PILL_BASE, isActive ? PILL_ACTIVE : PILL_INACTIVE)}
          >
            {p.label}
          </button>
        );
      })}

      {showCustom && (
        <Popover open={customOpen} onOpenChange={setCustomOpen}>
          <PopoverTrigger asChild>
            <button
              data-slot="date-range-bar-custom-trigger"
              type="button"
              className={cn(
                "inline-flex items-center gap-1.5",
                PILL_BASE,
                customActive ? PILL_ACTIVE : PILL_INACTIVE
              )}
            >
              <Calendar className="size-3" />
              {customLabel}
            </button>
          </PopoverTrigger>
          <PopoverContent data-slot="date-range-bar-custom" align="start" className="w-72 p-3">
            <p data-slot="date-range-bar-custom-title" className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Custom range
            </p>
            <div data-slot="date-range-bar-custom-fields" className="space-y-2">
              <div data-slot="date-range-bar-custom-field">
                <label htmlFor={`${fieldId}-from`} data-slot="date-range-bar-custom-field-label" className="mb-1 block text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                  From
                </label>
                <input
                  id={`${fieldId}-from`}
                  data-slot="date-range-bar-custom-input"
                  type="date"
                  value={localFrom}
                  max={localTo && localTo < latest ? localTo : latest}
                  onChange={(e) => {
                    const v = clamp(e.target.value);
                    setLocalFrom(v);
                    onCustomChange?.(v, localTo);
                  }}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground"
                />
              </div>
              <div data-slot="date-range-bar-custom-field">
                <label htmlFor={`${fieldId}-to`} data-slot="date-range-bar-custom-field-label" className="mb-1 block text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                  To
                </label>
                <input
                  id={`${fieldId}-to`}
                  data-slot="date-range-bar-custom-input"
                  type="date"
                  value={localTo}
                  min={localFrom || undefined}
                  max={latest}
                  onChange={(e) => {
                    /* Clearing the field puts today back: To is never empty. */
                    const v = clamp(e.target.value) || latest;
                    setLocalTo(v);
                    onCustomChange?.(localFrom, v);
                  }}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground"
                />
              </div>
              <p data-slot="date-range-bar-custom-hint" className="text-2xs text-muted-foreground">
                Up to today — future dates have no data.
              </p>
              <div data-slot="date-range-bar-custom-actions" className="flex justify-end gap-1.5 pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLocalFrom("");
                    setLocalTo(latest);
                    onCustomReset?.();
                    setCustomOpen(false);
                  }}
                >
                  Reset
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    onCustomApply?.(localFrom, localTo);
                    onSelect(customKey);
                    setCustomOpen(false);
                  }}
                >
                  Apply
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}

      {showingLabel && (
        <span data-slot="date-range-bar-showing" className="ml-auto text-xs text-muted-foreground">
          {showingLabel}
        </span>
      )}
      {onClear && (
        <Button
          data-slot="date-range-bar-clear"
          variant="link"
          size="xs"
          onClick={onClear}
          className={cn("h-auto p-0 text-xs", !showingLabel && "ml-auto")}
        >
          Clear
        </Button>
      )}
    </div>
  );
}

/** Today as ISO `YYYY-MM-DD` in the viewer's time zone. */
function isoToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
