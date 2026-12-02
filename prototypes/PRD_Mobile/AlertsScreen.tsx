import * as React from "react";
import { BellOff, Calendar, Check, ChevronDown, ChevronRight, CircleAlert, Clock, MapPin, RotateCw, Search, SearchX, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { Label } from "@accel/ui/components/ui/label";
import { ItemButton } from "@accel/ui/components/ui/item";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { Severity } from "@/types/detection";
import { ALERTS, AREA_OPTIONS, DATE_PRESETS, SEVERITY_OPTIONS, SITES, TODAY, TODAY_ISO, USE_CASE_OPTIONS, type MobileAlert } from "./data";
import { needsMe, useMobileStore, type AlertMeta } from "./store";
import { AppSheet, BIG, ScreenHeader, SeverityBadge } from "./parts";
import type { ForcedState } from "./StateTester";

type Filter = "action" | "all" | "handled";
type DatePreset = (typeof DATE_PRESETS)[number]["key"] | "custom";
type Kpi = "all" | Severity | "pending" | "escalated";
type Status = "pending" | "escalated" | "acknowledged" | "dismissed";

/* The web Detection Feed's six KPIs, on the alerts the phone can see. The dot carries the colour, as on the web cards. */
const KPIS: { key: Kpi; label: string; dot: string }[] = [
  { key: "all", label: "Total", dot: "bg-primary" },
  { key: "critical", label: "Critical", dot: "bg-severity-critical" },
  { key: "medium", label: "Medium", dot: "bg-severity-medium" },
  { key: "low", label: "Low", dot: "bg-severity-low" },
  { key: "pending", label: "Pending", dot: "bg-warning" },
  { key: "escalated", label: "Escalated", dot: "bg-success" },
];

/* Same pills as the web feed's Status column, plus "Acknowledged" for an alert handled on the phone without a case. */
const STATUS: Record<Status, { label: string; tone: "warning" | "success" | "info" | "neutral" }> = {
  pending: { label: "Pending", tone: "warning" },
  escalated: { label: "Escalated", tone: "success" },
  acknowledged: { label: "Acknowledged", tone: "info" },
  dismissed: { label: "Dismissed", tone: "neutral" },
};

function statusOf(meta?: AlertMeta): Status {
  if (meta?.state === "dismissed") return "dismissed";
  if (meta?.caseId || meta?.escalated) return "escalated";
  if (meta?.state === "acknowledged") return "acknowledged";
  return "pending";
}

export function AlertsScreen({
  forced,
  selectedId,
  onOpen,
  onRetry,
}: {
  forced: ForcedState;
  selectedId: string | null;
  onOpen: (id: string) => void;
  onRetry: () => void;
}) {
  const metas = useMobileStore((s) => s.alerts);
  const enabledSites = useMobileStore((s) => s.prefs.sites);
  const [filter, setFilter] = React.useState<Filter>("action");
  const [site, setSite] = React.useState<string | null>(null);
  const [sitePicker, setSitePicker] = React.useState(false);
  /* Date range, KPI, search and filters — the same controls as the web Detection Feed (site is the header switcher). */
  const [datePreset, setDatePreset] = React.useState<DatePreset>("all");
  const [custom, setCustom] = React.useState({ from: "", to: "" });
  const [kpi, setKpi] = React.useState<Kpi>("all");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [filterSheet, setFilterSheet] = React.useState(false);
  const [severities, setSeverities] = React.useState<Severity[]>([]);
  const [useCases, setUseCases] = React.useState<string[]>([]);
  const [areas, setAreas] = React.useState<string[]>([]);
  const sheetCount = severities.length + useCases.length + areas.length + (datePreset !== "all" ? 1 : 0);
  const activeCount = sheetCount + (kpi !== "all" ? 1 : 0) + (query.trim() ? 1 : 0);
  const clearSheet = () => {
    setSeverities([]);
    setUseCases([]);
    setAreas([]);
    setDatePreset("all");
    setCustom({ from: "", to: "" });
  };
  const narrowed = activeCount > 0;
  const clearAll = () => {
    setQuery("");
    clearSheet();
    setKpi("all");
    setSearchOpen(false);
  };

  /* A custom range only filters once both ends are set and in order. */
  const customValid = !!custom.from && !!custom.to && custom.from <= custom.to;
  const range =
    datePreset === "custom" ? (customValid ? custom : { from: "", to: "" }) : (DATE_PRESETS.find((p) => p.key === datePreset) ?? DATE_PRESETS[0]);
  const dateLabel =
    datePreset === "custom"
      ? customValid
        ? `${shortDate(custom.from)} – ${shortDate(custom.to)}`
        : "Custom date"
      : (DATE_PRESETS.find((p) => p.key === datePreset)?.label ?? "All time");

  const onSites = forced === "empty" ? [] : ALERTS.filter((a) => (site ? a.site === site : enabledSites[a.site] !== false));
  const scoped = onSites.filter((a) => !range.from || (a.date >= range.from && a.date <= range.to));
  const live = scoped.filter((a) => metas[a.id]?.state !== "dismissed");
  const kpiValue = (k: Kpi) => {
    if (k === "all") return live.length;
    if (k === "pending" || k === "escalated") return live.filter((a) => statusOf(metas[a.id]) === k).length;
    return live.filter((a) => a.severity === k).length;
  };
  /* The header's "need you" counts every date — a narrow range must not hide an alert that needs someone. */
  const actionCount = onSites.filter((a) => needsMe(a.id, a.urgent, metas)).length;
  const matched = scoped.filter((a) => matchesFilters(a, statusOf(metas[a.id]), query, severities, useCases, areas, kpi));
  const matchedActionCount = matched.filter((a) => needsMe(a.id, a.urgent, metas)).length;
  const matchedPending = matched.filter((a) => statusOf(metas[a.id]) === "pending").length;
  const shown = matched.filter((a) => {
    const m = metas[a.id];
    if (m?.state === "dismissed") return filter === "handled";
    if (filter === "action") return needsMe(a.id, a.urgent, metas);
    if (filter === "handled") return m?.state === "acknowledged";
    return true;
  });
  const groups = groupByDay(shown);
  const siteLabel = site ? SITES.find((s) => s.value === site)?.label : "All sites";

  /* A KPI is a filter toggle, as on the web. It widens the tab to "All" so the list shows what the card counted. */
  const pickKpi = (k: Kpi) => {
    const next = k === "all" || k === kpi ? "all" : k;
    setKpi(next);
    if (next !== "all") setFilter("all");
  };

  return (
    <div data-slot="mobile-alerts-page" className="flex h-full flex-col">
      <ScreenHeader
        title="Alerts"
        subtitle={
          <span data-slot="mobile-alerts-page-live" className="inline-flex items-center gap-1.5">
            <span data-slot="mobile-alerts-page-live-dot" className="size-2 animate-pulse rounded-full bg-success" />
            Live · {actionCount} need{actionCount === 1 ? "s" : ""} you
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setSitePicker(true)} className="h-9 rounded-full px-3 text-sm" aria-label={`Site: ${siteLabel}. Change site`}>
              <MapPin className="size-4" />
              <span data-slot="mobile-alerts-page-site" className="max-w-24 truncate">{siteLabel}</span>
              <ChevronDown className="size-4 text-muted-foreground" />
            </Button>
            <Button
              variant={searchOpen || query ? "secondary" : "outline"}
              size="icon-lg"
              onClick={() => setSearchOpen((o) => !o)}
              aria-label="Search alerts"
              aria-expanded={searchOpen}
              className="size-9 rounded-full"
            >
              <Search className="size-4" />
            </Button>
          </>
        }
      />

      {searchOpen && (
        <div data-slot="mobile-alerts-page-search" className="flex shrink-0 items-center gap-2 px-4 pt-3">
          <div data-slot="mobile-alerts-page-search-field" className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              autoFocus
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search alerts, areas, IDs…"
              aria-label="Search alerts"
              className="h-10 rounded-full pr-9 pl-10 text-md"
            />
            {query && (
              <Button variant="ghost" size="icon-sm" onClick={() => setQuery("")} aria-label="Clear search" className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full">
                <X className="size-4" />
              </Button>
            )}
          </div>
          <Button variant="ghost" onClick={() => { setQuery(""); setSearchOpen(false); }} className="h-10 px-2 text-md text-primary-ink">
            Cancel
          </Button>
        </div>
      )}

      <div data-slot="mobile-alerts-page-list" className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        {/* KPIs — the web feed's six as one compact stat card on a phone: dot + label over the number, 3 × 2. Tap to filter. */}
        <div data-slot="mobile-alerts-page-kpis" role="group" aria-label="Alert counts" className="mt-3 grid grid-cols-3 overflow-hidden rounded-2xl border border-border bg-card">
          {KPIS.map((k, i) => {
            const on = k.key !== "all" && kpi === k.key;
            return (
              <ItemButton
                key={k.key}
                variant="plain"
                selected={on}
                onClick={() => pickKpi(k.key)}
                aria-label={`${k.label}: ${forced === "loading" ? "loading" : kpiValue(k.key)}${k.key === "all" ? "" : on ? ", filtering" : ", tap to filter"}`}
                className={cn(
                  "flex-col items-start gap-1 rounded-none border-border px-3.5 py-3 transition-colors active:bg-muted",
                  i < 3 && "border-b",
                  i % 3 !== 2 && "border-r",
                  on && "bg-primary/10"
                )}
              >
                <span data-slot="mobile-alerts-page-kpi-label" className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <span data-slot="mobile-alerts-page-kpi-dot" className={cn("size-1.5 rounded-full", k.dot)} />
                  {k.label}
                </span>
                <span data-slot="mobile-alerts-page-kpi-value" className={cn("text-xl leading-none font-semibold tabular-nums", on ? "text-primary-ink" : "text-foreground")}>
                  {forced === "loading" ? "–" : kpiValue(k.key)}
                </span>
              </ItemButton>
            );
          })}
        </div>

        {/* Filters — the web feed's collapsible panel (date range included); on a phone it opens a sheet. */}
        <ItemButton variant="outline" onClick={() => setFilterSheet(true)} className="mt-2 min-h-12 gap-2.5 rounded-xl px-3.5">
          <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" />
          <span data-slot="mobile-alerts-page-filters-label" className="text-md font-semibold text-foreground">Filters</span>
          {activeCount > 0 && (
            <span data-slot="mobile-alerts-page-filters-count" className="rounded-full bg-primary-fill px-2 py-px text-xs font-semibold text-primary-foreground">
              {activeCount} active
            </span>
          )}
          <span data-slot="mobile-alerts-page-filters-showing" className="ml-auto truncate text-xs text-muted-foreground">
            Showing <strong data-slot="mobile-alerts-page-filters-range" className="font-semibold text-foreground">{dateLabel}</strong>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </ItemButton>

        <div data-slot="mobile-alerts-page-tabs" className="pt-3">
          <SegmentedControl
            type="single"
            variant="outline"
            size="lg"
            value={filter}
            onValueChange={(v) => v && setFilter(v as Filter)}
            aria-label="Show"
            className="flex gap-2"
          >
            <SegmentedControlItem value="action" className="h-9 px-3.5">
              Needs action
              {matchedActionCount > 0 && <span data-slot="mobile-alerts-page-count" className="rounded-full bg-severity-critical px-1.5 text-2xs font-bold text-status-foreground">{matchedActionCount}</span>}
            </SegmentedControlItem>
            <SegmentedControlItem value="all" className="h-9 px-3.5">All</SegmentedControlItem>
            <SegmentedControlItem value="handled" className="h-9 px-3.5">Handled</SegmentedControlItem>
          </SegmentedControl>
        </div>

        {forced !== "loading" && forced !== "error" && (
          <div data-slot="mobile-alerts-page-results" className="flex min-h-8 items-center gap-2 pt-2 text-sm text-muted-foreground">
            <span data-slot="mobile-alerts-page-results-text">
              <strong data-slot="mobile-alerts-page-results-count" className="font-semibold text-foreground">{matched.length}</strong> alert{matched.length === 1 ? "" : "s"} match · {matchedPending} pending
            </span>
            {narrowed && (
              <Button variant="link" onClick={clearAll} className="ml-auto h-auto p-0 text-sm text-primary-ink">
                Clear all
              </Button>
            )}
          </div>
        )}

        {forced === "loading" ? (
          <AlertSkeletons />
        ) : forced === "error" ? (
          <EmptyState
            icon={CircleAlert}
            title="Couldn't load alerts"
            description="Check your connection. New critical alerts still arrive as notifications."
            action={<Button variant="outline" onClick={onRetry} className="h-10 rounded-xl px-4"><RotateCw className="size-4" /> Try again</Button>}
            className="py-16"
          />
        ) : shown.length === 0 && narrowed ? (
          <EmptyState
            icon={SearchX}
            title="No alerts match"
            description={query ? `Nothing matches “${query.trim()}” with these filters.` : "No alerts match these filters."}
            action={<Button variant="outline" onClick={clearAll} className="h-10 rounded-xl px-4">Clear search and filters</Button>}
            className="py-16"
          />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={filter === "action" ? ShieldCheck : BellOff}
            title={forced === "empty" ? "No alerts yet" : filter === "action" ? "You're all caught up" : "Nothing here"}
            description={forced === "empty" ? "When DIP raises a situation at your sites, it shows up here and on your lock screen." : filter === "action" ? "Nothing needs you right now. We'll notify you the moment something does." : "No alerts match this filter."}
            action={filter !== "all" && forced !== "empty" ? <Button variant="outline" onClick={() => setFilter("all")} className="h-10 rounded-xl px-4">See all alerts</Button> : undefined}
            className="py-16"
          />
        ) : (
          groups.map(([day, items]) => (
            <section key={day} data-slot="mobile-alerts-page-day" className="pt-1">
              <h2 data-slot="mobile-alerts-page-day-title" className="sticky top-0 z-[var(--z-base)] bg-background/90 py-2 text-2xs font-bold tracking-wider text-muted-foreground uppercase backdrop-blur">
                {day === TODAY ? "Today" : day}
              </h2>
              <ul data-slot="mobile-alerts-page-items" className="flex flex-col gap-2.5">
                {items.map((a) => (
                  <li key={a.id} data-slot="mobile-alerts-page-item">
                    <AlertCard alert={a} meta={metas[a.id]} selected={selectedId === a.id} onOpen={() => onOpen(a.id)} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      <AppSheet
        open={filterSheet}
        onOpenChange={setFilterSheet}
        title="Filter alerts"
        footer={
          <div data-slot="mobile-alerts-page-filter-actions" className="flex w-full gap-2">
            <Button variant="outline" disabled={sheetCount === 0} onClick={clearSheet} className={cn(BIG, "flex-1")}>
              Clear
            </Button>
            <Button onClick={() => setFilterSheet(false)} className={cn(BIG, "flex-1")}>
              Show {matched.length} alert{matched.length === 1 ? "" : "s"}
            </Button>
          </div>
        }
      >
        <div data-slot="mobile-alerts-page-filter-groups" className="flex flex-col gap-5">
          <DateGroup preset={datePreset} onPreset={setDatePreset} custom={custom} onCustom={setCustom} />
          <FilterGroup label="Severity" options={SEVERITY_OPTIONS} value={severities} onChange={(v) => setSeverities(v as Severity[])} />
          <FilterGroup label="Use case" options={USE_CASE_OPTIONS} value={useCases} onChange={setUseCases} />
          <FilterGroup label="Area" options={AREA_OPTIONS} value={areas} onChange={setAreas} />
        </div>
      </AppSheet>

      <AppSheet open={sitePicker} onOpenChange={setSitePicker} title="Show alerts from">
        <div data-slot="mobile-alerts-page-site-options" className="flex flex-col gap-1">
          {[{ value: null as string | null, label: "All my sites" }, ...SITES].map((s) => (
            <ItemButton
              key={s.label}
              selected={site === s.value}
              onClick={() => {
                setSite(s.value);
                setSitePicker(false);
              }}
              className="min-h-12 justify-between rounded-xl text-md"
            >
              {s.label}
              {site === s.value && <Check className="size-5 text-primary-ink" />}
            </ItemButton>
          ))}
        </div>
      </AppSheet>
    </div>
  );
}

/** Text search over the same fields as the web feed's search, plus severity, use case, area and the KPI filter. */
function matchesFilters(a: MobileAlert, status: Status, query: string, severities: Severity[], useCases: string[], areas: string[], kpi: Kpi): boolean {
  if (severities.length && !severities.includes(a.severity)) return false;
  if (useCases.length && !useCases.includes(a.situation.useCase)) return false;
  if (areas.length && !areas.includes(a.situation.area)) return false;
  if (kpi === "pending" || kpi === "escalated") {
    if (status !== kpi) return false;
  } else if (kpi !== "all" && a.severity !== kpi) return false;
  const q = query.trim().toLowerCase();
  return !q || [a.id, a.title, a.areaDisplay, a.siteDisplay, a.summary, ...a.cameras].some((v) => v.toLowerCase().includes(q));
}

/** "2026-05-13" → "13 May". */
function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** The web feed's date range bar, as the first group in the filter sheet. Custom shows From / To inline — never past today. */
function DateGroup({
  preset,
  onPreset,
  custom,
  onCustom,
}: {
  preset: DatePreset;
  onPreset: (preset: DatePreset) => void;
  custom: { from: string; to: string };
  onCustom: (value: { from: string; to: string }) => void;
}) {
  const reversed = !!custom.from && !!custom.to && custom.from > custom.to;
  return (
    <div data-slot="mobile-alerts-page-filter-group" className="flex flex-col gap-2">
      <p data-slot="mobile-alerts-page-filter-label" className="flex items-center gap-1.5 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
        <Calendar className="size-3.5" aria-hidden /> Date range
      </p>
      <SegmentedControl
        type="single"
        variant="outline"
        size="lg"
        value={preset}
        onValueChange={(v) => v && onPreset(v as DatePreset)}
        aria-label="Date range"
        className="flex flex-wrap gap-2"
      >
        {DATE_PRESETS.map((p) => (
          <SegmentedControlItem key={p.key} value={p.key} className="h-10 px-3.5">
            {p.label}
          </SegmentedControlItem>
        ))}
        <SegmentedControlItem value="custom" className="h-10 px-3.5">
          <Calendar className="size-4" aria-hidden />
          Custom date
        </SegmentedControlItem>
      </SegmentedControl>
      {preset === "custom" && (
        <div data-slot="mobile-alerts-page-custom-fields" className="grid grid-cols-2 gap-2 pt-1">
          <div data-slot="mobile-alerts-page-custom-field" className="flex flex-col gap-1.5">
            <Label htmlFor="mobile-date-from">From</Label>
            <Input id="mobile-date-from" type="date" max={custom.to || TODAY_ISO} value={custom.from} onChange={(e) => onCustom({ ...custom, from: e.target.value })} className="h-11 rounded-xl text-md" />
          </div>
          <div data-slot="mobile-alerts-page-custom-field" className="flex flex-col gap-1.5">
            <Label htmlFor="mobile-date-to">To</Label>
            <Input id="mobile-date-to" type="date" min={custom.from || undefined} max={TODAY_ISO} value={custom.to} onChange={(e) => onCustom({ ...custom, to: e.target.value })} className="h-11 rounded-xl text-md" />
          </div>
          {reversed && <p data-slot="mobile-alerts-page-custom-error" className="col-span-2 text-sm text-destructive">“From” must be on or before “To”.</p>}
        </div>
      )}
    </div>
  );
}

/** A labelled group of multi-select chips in the filter sheet. */
function FilterGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <div data-slot="mobile-alerts-page-filter-group" className="flex flex-col gap-2">
      <p data-slot="mobile-alerts-page-filter-label" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">{label}</p>
      <SegmentedControl type="multiple" variant="outline" size="lg" value={value} onValueChange={onChange} aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <SegmentedControlItem key={o.value} value={o.value} className="h-10 px-3.5">
            {value.includes(o.value) && <Check className="size-4" aria-hidden />}
            {o.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </div>
  );
}

function groupByDay(alerts: MobileAlert[]): [string, MobileAlert[]][] {
  const map = new Map<string, MobileAlert[]>();
  for (const a of alerts) map.set(a.dateDisplay, [...(map.get(a.dateDisplay) ?? []), a]);
  return [...map.entries()];
}

/** Who or what the alert is about — the web row's asset / person / vehicle line. */
function subjectOf(a: MobileAlert): string | undefined {
  return a.situation.entities.find((e) => e.kind === "person" || e.kind === "vehicle" || e.kind === "object")?.label;
}

/**
 * One row of the web Detection Feed as a card, without a thumbnail: event ID and
 * severity, the detection and its subject, the location, then date, time and status.
 */
function AlertCard({ alert: a, meta, selected, onOpen }: { alert: MobileAlert; meta?: AlertMeta; selected: boolean; onOpen: () => void }) {
  const unread = a.urgent && meta?.state === "new";
  const status = STATUS[statusOf(meta)];
  const subject = subjectOf(a);
  return (
    <ItemButton
      variant="outline"
      selected={selected}
      onClick={onOpen}
      className={cn("flex-col items-stretch gap-2 rounded-2xl p-3.5 active:scale-[0.99]", meta?.state === "dismissed" && "opacity-70")}
    >
      <span data-slot="mobile-alert-card-top" className="flex items-center justify-between gap-2">
        <span data-slot="mobile-alert-card-id" className="truncate font-mono text-xs font-semibold text-muted-foreground">{a.id}</span>
        <SeverityBadge severity={a.severity} />
      </span>
      <span data-slot="mobile-alert-card-detection" className="flex min-w-0 flex-col gap-0.5">
        <span data-slot="mobile-alert-card-title" className="line-clamp-2 block text-md leading-snug font-semibold text-foreground">
          {unread && <span data-slot="mobile-alert-card-unread" aria-label="New" className="mr-1.5 mb-0.5 inline-block size-2 rounded-full bg-primary" />}
          {a.title}
        </span>
        <span data-slot="mobile-alert-card-subject" className="block truncate text-xs text-muted-foreground">
          {[a.useCase, subject].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span data-slot="mobile-alert-card-where" className="flex min-w-0 items-start gap-1.5 text-sm">
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span data-slot="mobile-alert-card-where-text" className="min-w-0 truncate">
          <span data-slot="mobile-alert-card-camera" className="text-foreground">{a.cameras.join(", ")}</span>
          <span data-slot="mobile-alert-card-place" className="text-muted-foreground"> · {a.areaDisplay} · {a.siteDisplay}</span>
        </span>
      </span>
      <span data-slot="mobile-alert-card-footer" className="flex items-center gap-3 border-t border-border pt-2.5 text-xs text-muted-foreground tabular-nums">
        <span data-slot="mobile-alert-card-date" className="inline-flex items-center gap-1.5">
          <Calendar className="size-3 shrink-0" aria-hidden /> {a.dateDisplay}
        </span>
        <span data-slot="mobile-alert-card-time" className="inline-flex items-center gap-1.5">
          <Clock className="size-3 shrink-0" aria-hidden /> {a.startedAt}
        </span>
        <StatusBadge tone={status.tone} className="ml-auto">{status.label}</StatusBadge>
      </span>
    </ItemButton>
  );
}

function AlertSkeletons() {
  return (
    <div data-slot="mobile-alerts-page-loading" aria-busy="true" aria-label="Loading alerts" className="flex flex-col gap-2.5 pt-4">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} data-slot="mobile-alerts-page-skeleton" className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3.5">
          <div data-slot="mobile-alerts-page-skeleton-top" className="flex justify-between">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}
