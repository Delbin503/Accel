import * as React from "react";
import { ArrowRight, BellOff, Briefcase, Check, ChevronDown, CircleAlert, MapPin, RotateCw, Search, SearchX, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { Severity } from "@/types/detection";
import { useDoneSteps } from "../PRD_Detection_Intelligence/store";
import { ALERTS, SEVERITY_OPTIONS, SITES, TODAY, USE_CASE_OPTIONS, type MobileAlert } from "./data";
import { needsMe, useMobileStore, type AlertMeta } from "./store";
import { AppSheet, BIG, MediaThumb, ScreenHeader, SeverityBadge } from "./parts";
import type { ForcedState } from "./StateTester";

type Filter = "action" | "all" | "handled";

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
  /* Search and filters — the same ones as the DIP tab: text, severity, use case (site is the header switcher). */
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [filterSheet, setFilterSheet] = React.useState(false);
  const [severities, setSeverities] = React.useState<Severity[]>([]);
  const [useCases, setUseCases] = React.useState<string[]>([]);
  const filterCount = severities.length + useCases.length;
  const narrowed = filterCount > 0 || query.trim().length > 0;
  const clearAll = () => { setQuery(""); setSeverities([]); setUseCases([]); setSearchOpen(false); };

  const visible = forced === "empty" ? [] : ALERTS.filter((a) => (site ? a.site === site : enabledSites[a.site] !== false));
  const actionCount = visible.filter((a) => needsMe(a.id, a.urgent, metas)).length;
  const matched = visible.filter((a) => matchesFilters(a, query, severities, useCases));
  const matchedActionCount = matched.filter((a) => needsMe(a.id, a.urgent, metas)).length;
  const shown = matched.filter((a) => {
    const m = metas[a.id];
    if (m?.state === "dismissed") return filter === "handled";
    if (filter === "action") return needsMe(a.id, a.urgent, metas);
    if (filter === "handled") return m?.state === "acknowledged";
    return true;
  });
  const groups = groupByDay(shown);
  const siteLabel = site ? SITES.find((s) => s.value === site)?.label : "All sites";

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
            <Button
              variant={filterCount ? "secondary" : "outline"}
              size="icon-lg"
              onClick={() => setFilterSheet(true)}
              aria-label={filterCount ? `Filter alerts, ${filterCount} active` : "Filter alerts"}
              className="relative size-9 rounded-full"
            >
              <SlidersHorizontal className="size-4" />
              {filterCount > 0 && (
                <span data-slot="mobile-alerts-page-filter-count" className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary-fill text-3xs font-bold text-primary-foreground">
                  {filterCount}
                </span>
              )}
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

      <div data-slot="mobile-alerts-page-filters" className="shrink-0 px-4 pt-3 pb-2">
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

      <div data-slot="mobile-alerts-page-list" className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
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
            <section key={day} data-slot="mobile-alerts-page-day" className="pt-2">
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
            <Button variant="outline" disabled={filterCount === 0} onClick={() => { setSeverities([]); setUseCases([]); }} className={cn(BIG, "flex-1")}>
              Clear
            </Button>
            <Button onClick={() => setFilterSheet(false)} className={cn(BIG, "flex-1")}>
              Show {matched.length} alert{matched.length === 1 ? "" : "s"}
            </Button>
          </div>
        }
      >
        <div data-slot="mobile-alerts-page-filter-groups" className="flex flex-col gap-5">
          <FilterGroup label="Severity" options={SEVERITY_OPTIONS} value={severities} onChange={(v) => setSeverities(v as Severity[])} />
          <FilterGroup label="Use case" options={USE_CASE_OPTIONS} value={useCases} onChange={setUseCases} />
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

/** Text search over the same fields as the DIP tab's search, plus severity and use case. */
function matchesFilters(a: MobileAlert, query: string, severities: Severity[], useCases: string[]): boolean {
  if (severities.length && !severities.includes(a.severity)) return false;
  if (useCases.length && !useCases.includes(a.situation.useCase)) return false;
  const q = query.trim().toLowerCase();
  return !q || [a.id, a.title, a.areaDisplay, a.siteDisplay, a.summary].some((v) => v.toLowerCase().includes(q));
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

const SEVERITY_EDGE: Record<MobileAlert["severity"], string> = {
  critical: "border-l-severity-critical",
  medium: "border-l-severity-medium",
  low: "border-l-severity-low",
};

/** The DIP card on a phone: severity + use case, title, place and time, detections combined, and the next step. No risk score. */
function AlertCard({ alert: a, meta, selected, onOpen }: { alert: MobileAlert; meta?: AlertMeta; selected: boolean; onOpen: () => void }) {
  const unread = a.urgent && meta?.state === "new";
  const next = useNextStep(a);
  return (
    <ItemButton
      variant="outline"
      selected={selected}
      onClick={onOpen}
      className={cn("items-start gap-3 rounded-2xl border-l-[3px] p-3 active:scale-[0.99]", SEVERITY_EDGE[a.severity], meta?.state === "dismissed" && "opacity-70")}
    >
      <MediaThumb src={a.image} alt={`Frame from ${a.cameras[0]}`} className="size-[76px] shrink-0 rounded-xl" />
      <span data-slot="mobile-alert-card-body" className="flex min-w-0 flex-1 flex-col gap-1">
        <span data-slot="mobile-alert-card-top" className="flex flex-wrap items-center gap-1.5">
          <SeverityBadge severity={a.severity} />
          <StatusBadge tone="neutral" dot={false} className="max-w-full truncate">{a.useCase}</StatusBadge>
        </span>
        <span data-slot="mobile-alert-card-title" className="line-clamp-2 block text-md leading-snug font-semibold text-foreground">
          {unread && <span data-slot="mobile-alert-card-unread" aria-label="New" className="mr-1.5 mb-0.5 inline-block size-2 rounded-full bg-primary" />}
          {a.title}
        </span>
        <span data-slot="mobile-alert-card-where" className="block truncate text-sm text-muted-foreground">
          {a.siteDisplay} · {a.areaDisplay}
        </span>
        <span data-slot="mobile-alert-card-when" className="block text-xs text-muted-foreground tabular-nums">
          From {a.startedAt} · developing {a.duration} · {a.signals.length} detection{a.signals.length === 1 ? "" : "s"} combined
        </span>
        {next && (
          <span data-slot="mobile-alert-card-next" className="mt-0.5 flex items-start gap-1.5 text-sm font-medium text-foreground">
            <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-primary-ink" aria-hidden />
            <span data-slot="mobile-alert-card-next-text" className="line-clamp-2">{next}</span>
          </span>
        )}
        <AlertStateLine meta={meta} />
      </span>
    </ItemButton>
  );
}

/** The DIP card's next step: the first suggested step not yet ticked (ticks are shared with the DIP drawer). */
function useNextStep(a: MobileAlert): string | null {
  const done = useDoneSteps(a.id);
  const steps = a.situation.recommendation;
  const i = steps.findIndex((_, j) => !done.includes(j));
  if (steps.length === 0) return null;
  if (i === -1) return `All ${steps.length} steps done`;
  return i === 0 ? a.situation.nextAction : steps[i].replace(/\.$/, "");
}

function AlertStateLine({ meta }: { meta?: AlertMeta }) {
  if (!meta || meta.state === "new") return null;
  if (meta.caseId)
    return (
      <span data-slot="mobile-alert-card-state" className="inline-flex items-center gap-1 text-xs font-semibold text-primary-ink">
        <Briefcase className="size-3" /> {meta.caseId}
      </span>
    );
  if (meta.state === "dismissed")
    return <span data-slot="mobile-alert-card-state" className="text-xs text-muted-foreground">Dismissed · {meta.dismissReason}</span>;
  return (
    <span data-slot="mobile-alert-card-state" className="inline-flex items-center gap-1 text-xs font-semibold text-success">
      <Check className="size-3" /> {meta.escalated ? "Escalated" : meta.assignee ? `Assigned to ${meta.assignee}` : "Acknowledged by you"}
    </span>
  );
}

function AlertSkeletons() {
  return (
    <div data-slot="mobile-alerts-page-loading" aria-busy="true" aria-label="Loading alerts" className="flex flex-col gap-2.5 pt-4">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} data-slot="mobile-alerts-page-skeleton" className="flex gap-3 rounded-2xl border border-border bg-card p-3">
          <Skeleton className="size-[76px] rounded-xl" />
          <div data-slot="mobile-alerts-page-skeleton-lines" className="flex flex-1 flex-col gap-2 py-1">
            <Skeleton className="h-4 w-20 rounded-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
