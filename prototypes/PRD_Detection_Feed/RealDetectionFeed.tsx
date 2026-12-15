import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Search,
  Trash2,
  MapPin,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  X,
  Check,
  Link2,
  CheckSquare,
  Download,
} from "lucide-react";
import { SkeletonList, ErrorState, ListFooter, type ForcedState } from "./shared";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { ItemButton } from "@accel/ui/components/ui/item";
import { cn } from "@accel/ui/lib/utils";
import { eventImage } from "@/mocks/detectionImages";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { KpiCard, KpiGrid, type KpiTone } from "@accel/ui/components/shared/KpiCard";
import { DateRangeBar } from "@accel/ui/components/shared/DateRangeBar";
import { MOCK_EVENTS, DATE_GROUPS, FILTER_OPTIONS, MOCK_DISMISSED } from "@/mocks/detectionFeed";
import type { DetectionEvent } from "@/types/detection";
import type { EscalateFormData } from "@/pages/detection-feed/EscalateModal";
import { SeverityBadge } from "@/pages/detection-feed/shared";
import { parseEventText } from "@/pages/detection-feed/shared-utils";
import { EventDrawer } from "@/pages/detection-feed/EventDrawer";
import { EventsTable, type EventsTableProps } from "@/pages/detection-feed/EventsTable";
import { EscalateModal } from "@/pages/detection-feed/EscalateModal";
import { DismissModal } from "@/pages/detection-feed/DismissModal";
import { LinkCaseModal } from "@/pages/detection-feed/LinkCaseModal";
import { useIncidentCasesStore } from "@/stores/useIncidentCasesStore";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";

/* ─── Types ──────────────────────────────────────────────────────────────── */

type DatePreset = "all" | "today" | "yesterday" | "week" | "month" | "custom";
type KpiFilter = "all" | "critical" | "medium" | "low" | "pending" | "escalated";

interface Filters {
  severity: string[];
  type: string[];
  site: string[];
  area: string[];
  model: string[];
}

const EMPTY_FILTERS: Filters = { severity: [], type: [], site: [], area: [], model: [] };

/* Area options derived from the event data (FILTER_OPTIONS has no area list). */
const AREA_OPTIONS = Array.from(
  new Map(MOCK_EVENTS.map((e) => [e.area, e.areaDisplay] as const)).entries()
)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label));

/* Feed order — the same sort dropdown as Recordings. Events stay grouped by day;
   the order applies within each day. */
type SortKey = "newest" | "oldest" | "duration";
const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "newest", label: "Newest First" },
  { key: "oldest", label: "Oldest First" },
  { key: "duration", label: "Longest Duration" },
];
const newestFirst = (a: DetectionEvent, b: DetectionEvent) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time);
/** How long the event lasted, in seconds — read from the "8m 24s" the summary states.
    Events carry no duration field; ones that state none count as 0 and sort last. */
function eventDurationSec(e: DetectionEvent): number {
  const m = e.summary.match(/(\d+)m\s*(\d+)s/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}
const SORTERS: Record<SortKey, (a: DetectionEvent, b: DetectionEvent) => number> = {
  newest: newestFirst,
  oldest: (a, b) => newestFirst(b, a),
  duration: (a, b) => eventDurationSec(b) - eventDurationSec(a) || newestFirst(a, b),
};

/* PROTOTYPE-ONLY: the real mock has ~14 events, too few to exercise Load-older / the
   150 cap. Clone the real events (keeps full card fidelity) onto the existing date
   buckets so the listing pattern is testable. Drop this when promoting to src. */
const FEED_DATA: DetectionEvent[] = (() => {
  const base = MOCK_EVENTS;
  const out: DetectionEvent[] = [...base];
  const dates = ["2026-05-19", "2026-05-18"];
  for (let i = 0; i < 200; i++) {
    const src = base[i % base.length];
    out.push({
      ...src,
      id: `${src.id}-c${i}`,
      date: dates[i % dates.length],
      status: i % 5 === 0 ? "escalated" : "pending",
    });
  }
  return out;
})();

/* ─── CCTV thumbnail with bboxes ─────────────────────────────────────────── */

function EventThumb({ event, selected }: { event: DetectionEvent; selected: boolean }) {
  const frame = eventImage(event.id);

  return (
    <div data-slot="event-thumb" className="relative h-[90px] w-[140px] flex-shrink-0 overflow-hidden rounded-md bg-[linear-gradient(135deg,#2a1a0e_0%,#1a1a1a_100%)]">
      {frame && (
        <img
          src={frame}
          alt={`${event.camera} at ${event.time} — ${event.typeLabel}`}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <div
        className={cn(
          "absolute left-1.5 top-1.5 z-10 flex size-4 items-center justify-center rounded border border-media-foreground/80",
          selected ? "bg-primary border-primary" : "bg-scrim/60"
        )}
      >
        {selected && <Check className="size-2.5 text-media-foreground" strokeWidth={3} />}
      </div>
      {/* Only events without a captured frame need the synthetic overlay. */}
      {!frame && event.bboxes.map((box, i) => (
        <React.Fragment key={i}>
          <div
            className={cn(
              "absolute border-2",
              box.variant === "person"  ? "border-info bg-info/10"
              : box.variant === "vehicle" ? "border-violet bg-violet/10"
              : "border-primary bg-primary/10"
            )}
            style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
          />
          <span
            className={cn(
              "absolute -translate-y-full rounded-sm px-0.5 py-px text-3xs font-semibold",
              box.variant === "person"  ? "bg-info text-status-foreground"
              : box.variant === "vehicle" ? "bg-violet text-status-foreground"
              : "bg-primary-fill text-primary-foreground"
            )}
            style={{ top: box.top, left: box.left }}
          >
            {box.label}
          </span>
        </React.Fragment>
      ))}
      <span className="absolute bottom-1.5 left-1.5 rounded bg-scrim/75 px-1 py-px font-mono text-2xs text-media-foreground">
        {event.time.slice(0, 5)}
      </span>
    </div>
  );
}

/* ─── Individual event card ──────────────────────────────────────────────── */

function EventCard({
  event,
  selected,
  onSelect,
  onOpen,
  onEscalate,
  onDismiss,
  onLink,
  onViewCase,
}: {
  event: DetectionEvent;
  selected: boolean;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
  onEscalate: (id: string) => void;
  onDismiss: (id: string) => void;
  onLink: (id: string) => void;
  onViewCase: () => void;
}) {
  return (
    <div data-slot="event-card"
      onClick={() => onOpen(event.id)}
      className={cn(
        "relative grid cursor-pointer rounded-xl border border-l-[3px] bg-card p-3.5 transition-all hover:bg-muted/30",
        "grid-cols-[140px_1fr] gap-3",
        "sm:grid-cols-[140px_1fr_auto] sm:gap-4",
        selected ? "border-primary bg-primary/10" : "border-border"
        /* Escalated cards used to fade to opacity-75, which dropped their text
           below 4.5:1; the "Escalated" status badge already marks them. */
      )}
      style={{ borderLeftColor: `var(--severity-${event.severity})` }}
    >
      {/* Thumbnail — row 1 col 1 */}
      <div data-slot="event-card-thumb" className="self-start" onClick={(e) => { e.stopPropagation(); onSelect(event.id); }}>
        <EventThumb event={event} selected={selected} />
      </div>

      {/* Body — row 1 col 2 */}
      <div data-slot="event-card-body" className="min-w-0">
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          <SeverityBadge severity={event.severity} />
          <span className="text-base font-semibold text-foreground">{event.typeLabel}</span>
          {event.status === "escalated" && (
            <span className="inline-flex items-center gap-1 rounded bg-success/15 px-1.5 py-0.5 text-3xs font-bold uppercase tracking-wider text-success">
              <span className="size-1.5 rounded-full bg-success" />
              Escalated
            </span>
          )}
          <span
            title={event.useCaseTitle}
            className="cursor-help rounded border border-border bg-muted px-1.5 py-px font-mono text-xs text-muted-foreground hover:border-primary hover:text-primary-ink"
          >
            {event.useCaseId}
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-violet/20 bg-violet/15 px-1.5 py-px font-mono text-2xs text-muted-foreground hover:border-violet hover:text-violet">
            <span className="size-1.5 rounded-full bg-violet" />
            {event.model}
          </span>
        </div>
        <p className="mb-2 text-base leading-relaxed text-muted-foreground">
          {parseEventText(event.summary)}
        </p>
        <div className="flex flex-wrap items-center gap-3.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-2.5" />
            {event.siteDisplay} · {event.areaDisplay} · {event.camera}
          </span>
        </div>
      </div>

      {/* Action buttons — row 2 full-width on mobile, col 3 row 1 on desktop */}
      <div data-slot="event-card-actions"
        className="col-span-2 flex flex-wrap gap-1.5 sm:col-span-1 sm:flex-col sm:items-stretch sm:self-start sm:gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {event.status === "escalated" ? (
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={(e) => { e.stopPropagation(); onViewCase(); }}
          >
            View Case →
          </Button>
        ) : (
          <>
            <Button size="sm" className="text-xs" onClick={() => onEscalate(event.id)}>
              Escalate New Case
            </Button>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => onLink(event.id)}>
              Link Existing Case
            </Button>
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => onDismiss(event.id)}>
              Dismiss
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Multi-select filter dropdown ──────────────────────────────────────── */

interface FilterDropdownProps {
  label: string;
  options: readonly { value: string; label: string; color?: string }[];
  selected: string[];
  onChange: (values: string[]) => void;
}

function FilterDropdown({ label, options, selected, onChange }: FilterDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const hasValue = selected.length > 0;
  const displayLabel = hasValue
    ? selected.length === 1
      ? (options.find((o) => o.value === selected[0])?.label ?? label)
      : `${selected.length} selected`
    : label;

  function toggle(value: string) {
    onChange(
      selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ItemButton
          variant="plain"
          className={cn(
            "justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-base transition-colors hover:border-primary hover:bg-card",
            open ? "border-primary" : "border-border",
            hasValue ? "text-primary-ink" : "text-muted-foreground"
          )}
        >
          <TruncatedText text={displayLabel} className="font-medium" />
          <ChevronDown
            className={cn(
              "size-3.5 flex-shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
          />
        </ItemButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 p-1.5">
        {options.map((opt) => {
          const checked = selected.includes(opt.value);
          return (
            <ItemButton
              variant="plain"
              key={opt.value}
              onClick={() => toggle(opt.value)}
              className="gap-2 rounded px-2 py-1.5 text-base text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <div
                className={cn(
                  "flex size-3.5 flex-shrink-0 items-center justify-center rounded border transition-colors",
                  checked ? "border-primary bg-primary" : "border-muted-foreground/40"
                )}
              >
                {checked && (
                  <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />
                )}
              </div>
              {opt.color && (
                <span
                  className="size-1.5 flex-shrink-0 rounded-full"
                  style={{ background: opt.color }}
                />
              )}
              {opt.label}
            </ItemButton>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

/* ─── Collapsible filter panel ───────────────────────────────────────────── */

function FilterPanel({
  filters,
  onChange,
  search,
  onSearchChange,
  datePreset,
  dateFrom,
  dateTo,
  additionalActiveCount = 0,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  search: string;
  onSearchChange: (v: string) => void;
  datePreset: DatePreset;
  dateFrom: string;
  dateTo: string;
  additionalActiveCount?: number;
}) {
  const [open, setOpen] = React.useState(false);
  const filterCount = Object.values(filters).reduce((sum, arr) => sum + arr.length, 0);
  const dateActive = datePreset !== "all" ? 1 : 0;
  const activeCount = filterCount + (search ? 1 : 0) + dateActive + additionalActiveCount;

  function setGroup(group: keyof Filters, values: string[]) {
    onChange({ ...filters, [group]: values });
  }

  const presetSummary =
    datePreset === "custom" && dateFrom && dateTo
      ? `${dateFrom} – ${dateTo}`
      : DATE_PRESETS.find((p) => p.key === datePreset)?.label ?? "All time";

  return (
    <div data-slot="detection-feed-filter-panel" className="rounded-xl border border-border bg-card">
      <div data-slot="detection-feed-filter-panel-header"
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <ItemButton variant="plain" type="button" onClick={() => setOpen((v) => !v)} className="min-w-0 flex-1 gap-2.5 hover:bg-transparent">
          <SlidersHorizontal className="size-4 flex-shrink-0 text-muted-foreground" />
          <span className="text-base font-semibold text-foreground">Filters</span>
          {activeCount > 0 ? (
            <span className="rounded-full bg-primary-fill px-2 py-px text-xs font-semibold text-primary-foreground">
              {activeCount} active
            </span>
          ) : (
            <div className="hidden flex-wrap gap-1.5 sm:flex">
              {["All sites", "All areas", "All models"].map((l) => (
                <span
                  key={l}
                  className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground"
                >
                  {l}
                </span>
              ))}
            </div>
          )}
          <span className="ml-auto hidden text-xs text-muted-foreground sm:block">
            Showing <strong className="text-foreground">{presetSummary}</strong>
          </span>
        </ItemButton>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-xs" className="size-auto p-0 hover:bg-transparent dark:hover:bg-transparent" type="button" aria-label={open ? "Collapse filters" : "Expand filters"} onClick={() => setOpen((v) => !v)}>
            {open ? (
              <ChevronUp className="size-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="size-4 text-muted-foreground" />
            )}
          </Button>
        </div>
      </div>

      {open && (
        <div data-slot="detection-feed-filter-panel-body" className="space-y-3 rounded-b-xl border-t border-border bg-background px-4 py-4">
          {/* Search — second row */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by ID, asset, person, camera..."
              className="h-9 w-full pl-9 text-base"
            />
          </div>
          {/* Dropdowns — severity & type come from KPI cards, date from the range bar */}
          <div data-slot="detection-feed-filter-panel-dropdowns" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { key: "site" as const, label: "Site", opts: FILTER_OPTIONS.site },
              { key: "area" as const, label: "Area", opts: AREA_OPTIONS },
              { key: "model" as const, label: "Detection Model", opts: FILTER_OPTIONS.model },
            ].map(({ key, label, opts }) => (
              <div key={key}>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {label}
                </div>
                <FilterDropdown
                  label={`All ${label.toLowerCase()}`}
                  options={opts}
                  selected={filters[key]}
                  onChange={(v) => setGroup(key, v)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Selection bar ──────────────────────────────────────────────────────── */

function SelectionBar({
  count,
  onClear,
  onDismissAll,
  onExportAll,
  onLinkAll,
  onEscalateAll,
}: {
  count: number;
  onClear: () => void;
  onDismissAll: () => void;
  onExportAll: () => void;
  onLinkAll: () => void;
  onEscalateAll: () => void;
}) {
  if (count === 0) return null;
  return (
    <div data-slot="selection-bar" className="fixed inset-x-6 bottom-6 z-50 mx-auto flex max-w-4xl flex-wrap items-center gap-3 rounded-xl border border-primary bg-card px-4 py-3 shadow-[0_16px_48px_hsl(var(--primary)/0.25)]">
      {/* Count badge */}
      <div className="flex items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-lg bg-primary-fill text-primary-foreground">
          <CheckSquare className="size-3.5" />
        </div>
        <span className="text-base font-semibold text-foreground">
          {count} event{count > 1 ? "s" : ""} selected
        </span>
      </div>

      <div data-slot="selection-bar-actions" className="ml-auto flex flex-wrap items-center gap-1.5">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-sm text-muted-foreground"
          onClick={onClear}
        >
          <X className="size-3.5" />
          Clear selection
        </Button>
        <div className="mx-1 h-4 w-px bg-border" />
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-sm"
          onClick={onDismissAll}
        >
          <Trash2 className="size-3.5" />
          Dismiss
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-sm"
          onClick={onExportAll}
        >
          <Download className="size-3.5" />
          Export Clip
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-sm"
          onClick={onLinkAll}
        >
          <Link2 className="size-3.5" />
          Link Existing Case
        </Button>
        <Button size="sm" className="gap-1.5 text-sm" onClick={onEscalateAll}>
          Escalate New Case
        </Button>
      </div>
    </div>
  );
}

/* ─── KPI card configs ───────────────────────────────────────────────────── */

const KPI_CONFIGS: {
  key: KpiFilter;
  label: string;
  accent: KpiTone;
  getValue: (events: DetectionEvent[]) => number;
  sub: string;
}[] = [
  { key: "all",       label: "Total",     accent: "primary",      getValue: (e) => e.length,                                     sub: "Across 3 sites" },
  { key: "critical",  label: "Critical",  accent: "severity-critical", getValue: (e) => e.filter((x) => x.severity === "critical").length, sub: "Immediate threat" },
  { key: "medium",    label: "Medium",    accent: "severity-medium",   getValue: (e) => e.filter((x) => x.severity === "medium").length,   sub: "Needs review" },
  { key: "low",       label: "Low",       accent: "severity-low",      getValue: (e) => e.filter((x) => x.severity === "low").length,      sub: "Informational" },
  { key: "pending",   label: "Pending",   accent: "warning",      getValue: (e) => e.filter((x) => x.status === "pending").length,    sub: "Awaiting triage" },
  { key: "escalated", label: "Escalated", accent: "success",      getValue: (e) => e.filter((x) => x.status === "escalated").length,  sub: "In incident case" },
];

/* ─── Date presets ───────────────────────────────────────────────────────── */

const DATE_PRESETS: { key: DatePreset; label: string; display: string }[] = [
  { key: "all", label: "All time", display: "all dates" },
  { key: "today", label: "Today", display: "19 May 2026" },
  { key: "yesterday", label: "Yesterday", display: "18 May 2026" },
  { key: "week", label: "This Week", display: "13 – 19 May 2026" },
  { key: "month", label: "This Month", display: "1 – 19 May 2026" },
  // "custom" is not in this list — rendered separately with its own date inputs
];

/* ─── Page ───────────────────────────────────────────────────────────────── */

export default function DetectionFeedPage({
  forced = "normal",
  onResolveForced = () => {},
  headerActions,
  layout = "table",
}: {
  forced?: ForcedState;
  onResolveForced?: () => void;
  /** Extra controls at the end of the page header's actions (the DIP / Detection Feed tabs). */
  headerActions?: React.ReactNode;
  /** Phase 1 and 1.3 list events in a table; the Phase 2 DIP prototype keeps the cards. */
  layout?: "table" | "cards";
}) {
  const navigate = useNavigate();
  const { createCase, linkEvents: storeLinkEvents } = useIncidentCasesStore();

  // PROTOTYPE-ONLY listing state (Load-older / cap). Drop when promoting.
  const [loadedCount, setLoadedCount] = React.useState(20);
  const [loadingOlder, setLoadingOlder] = React.useState(false);
  const PAGE = 20;

  const [datePreset, setDatePreset] = React.useState<DatePreset>("all");
  const [sort, setSort] = React.useState<SortKey>("newest");
  const [sortOpen, setSortOpen] = React.useState(false);
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [kpiFilter, setKpiFilter] = React.useState<KpiFilter>("all");
  const [filters, setFilters] = React.useState<Filters>(EMPTY_FILTERS);
  const [search, setSearch] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  // /detection-feed/:eventId (e.g. a dashboard detection card) opens on that event.
  const { eventId: routeEventId } = useParams<{ eventId?: string }>();
  const [drawerEventId, setDrawerEventId] = React.useState<string | null>(routeEventId ?? null);
  const [escalateEventId, setEscalateEventId] = React.useState<string | null>(null);
  const [dismissEventId, setDismissEventId] = React.useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = React.useState<Set<string>>(new Set());
  const [localEscalated, setLocalEscalated] = React.useState<Set<string>>(new Set());
  /* Maps eventId → caseId for "View Case →" navigation */
  const [eventCaseMap, setEventCaseMap] = React.useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    FEED_DATA.forEach((e) => { if (e.caseId) map[e.id] = e.caseId; });
    return map;
  });
  /* Link-to-case modal: holds eventIds + their site */
  const [linkModalEventIds, setLinkModalEventIds] = React.useState<string[]>([]);
  const [linkModalSite, setLinkModalSite] = React.useState({ site: "", siteDisplay: "" });

  /* ── Derived events with local overrides ────────────────────────────── */
  const allEvents = React.useMemo(
    () =>
      FEED_DATA.map((e) => ({
        ...e,
        status: dismissedIds.has(e.id)
          ? ("dismissed" as const)
          : localEscalated.has(e.id)
          ? ("escalated" as const)
          : e.status,
      })),
    [dismissedIds, localEscalated]
  );

  const visibleEvents = React.useMemo(() => {
    let ev = allEvents.filter((e) => e.status !== "dismissed");

    if (datePreset === "today") ev = ev.filter((e) => e.date === "2026-05-19");
    else if (datePreset === "yesterday") ev = ev.filter((e) => e.date === "2026-05-18");
    else if (datePreset === "custom" && dateFrom && dateTo)
      ev = ev.filter((e) => e.date >= dateFrom && e.date <= dateTo);

    if (kpiFilter === "critical")  ev = ev.filter((e) => e.severity === "critical");
    else if (kpiFilter === "medium") ev = ev.filter((e) => e.severity === "medium");
    else if (kpiFilter === "low") ev = ev.filter((e) => e.severity === "low");
    else if (kpiFilter === "pending") ev = ev.filter((e) => e.status === "pending");
    else if (kpiFilter === "escalated") ev = ev.filter((e) => e.status === "escalated");

    if (filters.severity.length > 0)
      ev = ev.filter((e) => filters.severity.includes(e.severity));
    if (filters.type.length > 0) ev = ev.filter((e) => filters.type.includes(e.type));
    if (filters.site.length > 0) ev = ev.filter((e) => filters.site.includes(e.site));
    if (filters.area.length > 0) ev = ev.filter((e) => filters.area.includes(e.area));
    if (filters.model.length > 0) ev = ev.filter((e) => filters.model.includes(e.modelKey));

    if (search.trim()) {
      const q = search.toLowerCase();
      ev = ev.filter(
        (e) =>
          e.id.toLowerCase().includes(q) ||
          e.typeLabel.toLowerCase().includes(q) ||
          e.areaDisplay.toLowerCase().includes(q) ||
          e.siteDisplay.toLowerCase().includes(q) ||
          (e.assetId?.toLowerCase().includes(q) ?? false) ||
          (e.personId?.toLowerCase().includes(q) ?? false)
      );
    }

    return [...ev].sort(SORTERS[sort]);
  }, [allEvents, datePreset, dateFrom, dateTo, kpiFilter, filters, search, sort]);

  const isSelecting = selectedIds.size > 0;

  // PROTOTYPE-ONLY: show loadedCount events; Load-older adds another PAGE (no cap).
  const loadedEvents = React.useMemo(
    () => visibleEvents.slice(0, loadedCount),
    [visibleEvents, loadedCount]
  );
  const footerMode: "more" | "caught-up" =
    loadedCount >= visibleEvents.length ? "caught-up" : "more";

  // Reset the window whenever the filter scope changes.
  const [prevScope, setPrevScope] = React.useState({ datePreset, kpiFilter, filters, search });
  if (
    prevScope.datePreset !== datePreset || prevScope.kpiFilter !== kpiFilter ||
    prevScope.filters !== filters || prevScope.search !== search
  ) {
    setPrevScope({ datePreset, kpiFilter, filters, search });
    setLoadedCount(PAGE);
  }

  function loadOlder() {
    if (loadingOlder || footerMode !== "more") return;
    setLoadingOlder(true);
    window.setTimeout(() => {
      setLoadedCount((c) => Math.min(c + PAGE, visibleEvents.length));
      setLoadingOlder(false);
    }, 500);
  }

  const grouped = React.useMemo(
    () =>
      /* Days run newest → oldest, except Oldest First, which turns the days round too. */
      (sort === "oldest" ? [...DATE_GROUPS].reverse() : DATE_GROUPS).map((g) => ({
        ...g,
        events: loadedEvents
          .filter((e) => e.date === g.key)
          .filter((e) => !isSelecting || e.status !== "escalated"),
      })).filter((g) => g.events.length > 0),
    [loadedEvents, isSelecting, sort]
  );

  /* The table runs newest day first (oldest first when sorted that way), as the day groups do. */
  const listed = grouped.flatMap((g) => g.events);

  const exportClip = (event: DetectionEvent) =>
    toast.success("Exporting clip", { description: `${event.id} · ${event.camera}` });

  const tableProps: Omit<EventsTableProps, "events"> = {
    selectedIds,
    onToggle: toggleSelect,
    onToggleAll: (checked) => setSelectedIds(checked ? new Set(listed.map((e) => e.id)) : new Set()),
    onOpen: setDrawerEventId,
    onEscalate: setEscalateEventId,
    onLink: openLinkModal,
    onDismiss: setDismissEventId,
    onExportClip: exportClip,
    onViewCase: (event) => {
      const caseId = eventCaseMap[event.id];
      navigate(caseId ? `/incidents/${caseId}` : "/incidents");
    },
  };

  const pendingCount = visibleEvents.filter((e) => e.status === "pending").length;

  const hasActiveFilters =
    kpiFilter !== "all" ||
    search.trim().length > 0 ||
    filters.severity.length > 0 ||
    filters.type.length > 0 ||
    filters.site.length > 0 ||
    filters.model.length > 0;

  const drawerEvent = drawerEventId
    ? (allEvents.find((e) => e.id === drawerEventId) ?? null)
    : null;
  const escalateEvent =
    escalateEventId && escalateEventId !== "__batch__"
      ? (allEvents.find((e) => e.id === escalateEventId) ?? null)
      : null;
  const dismissEvent =
    dismissEventId && dismissEventId !== "__batch__"
      ? (allEvents.find((e) => e.id === dismissEventId) ?? null)
      : null;

  /* ── Handlers ────────────────────────────────────────────────────────── */

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleKpiClick(key: KpiFilter) {
    setKpiFilter((prev) => (prev === key ? "all" : key));
  }

  function confirmEscalate(data: EscalateFormData) {
    if (escalateEventId && escalateEventId !== "__batch__") {
      const ev = allEvents.find((e) => e.id === escalateEventId);
      if (!ev) return;
      const caseId = createCase({
        title: data.title,
        severity: data.severity,
        site: ev.site,
        siteDisplay: ev.siteDisplay,
        assignedTo: data.assignee,
        incidentIds: [escalateEventId],
        notes: data.notes,
      });
      setLocalEscalated((prev) => new Set([...prev, escalateEventId]));
      setEventCaseMap((prev) => ({ ...prev, [escalateEventId]: caseId }));
      toast.success("Case created", {
        description: `${caseId} created. Event ${escalateEventId} linked.`,
      });
    } else {
      const selectedArr = allEvents.filter((e) => selectedIds.has(e.id));
      const first = selectedArr[0];
      if (!first) return;
      const count = selectedIds.size;
      const idArr = [...selectedIds];
      const caseId = createCase({
        title: data.title,
        severity: data.severity,
        site: first.site,
        siteDisplay: first.siteDisplay,
        assignedTo: data.assignee,
        incidentIds: idArr,
        notes: data.notes,
      });
      setLocalEscalated((prev) => new Set([...prev, ...selectedIds]));
      setEventCaseMap((prev) => {
        const next = { ...prev };
        idArr.forEach((id) => { next[id] = caseId; });
        return next;
      });
      setSelectedIds(new Set());
      toast.success(`${count} event${count > 1 ? "s" : ""} escalated`, {
        description: `${caseId} created and linked.`,
      });
    }
    setEscalateEventId(null);
  }

  function openLinkModal(eventId: string) {
    const ev = allEvents.find((e) => e.id === eventId);
    if (!ev) return;
    setLinkModalEventIds([eventId]);
    setLinkModalSite({ site: ev.site, siteDisplay: ev.siteDisplay });
  }

  function confirmLink(caseId: string) {
    storeLinkEvents(caseId, linkModalEventIds);
    setLocalEscalated((prev) => new Set([...prev, ...linkModalEventIds]));
    setEventCaseMap((prev) => {
      const next = { ...prev };
      linkModalEventIds.forEach((id) => { next[id] = caseId; });
      return next;
    });
    if (linkModalEventIds.length === 1) {
      toast.success("Linked to case", {
        description: `Event ${linkModalEventIds[0]} added to ${caseId}.`,
      });
    } else {
      setSelectedIds(new Set());
      toast.success(`${linkModalEventIds.length} events linked`, {
        description: `All selected events added to ${caseId}.`,
      });
    }
    setLinkModalEventIds([]);
  }

  function confirmDismiss() {
    if (dismissEventId && dismissEventId !== "__batch__") {
      setDismissedIds((prev) => new Set([...prev, dismissEventId]));
      if (drawerEventId === dismissEventId) setDrawerEventId(null);
      toast.success("Event dismissed", {
        description: `${dismissEventId} has been marked as a false positive.`,
      });
    } else {
      const count = selectedIds.size;
      setDismissedIds((prev) => new Set([...prev, ...selectedIds]));
      setSelectedIds(new Set());
      toast.success(`${count} event${count > 1 ? "s" : ""} dismissed`, {
        description: "Events marked as false positives and removed from feed.",
      });
    }
    setDismissEventId(null);
  }

  /* ─────────────────────────────────────────────────────────────────────── */

  return (
    <div data-slot="detection-feed-page" className="flex flex-col gap-4">
      {/* ── Page header ─────────────────────────────────────────────────── */}
      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>
            <span className="flex items-center gap-2.5">
              Detection Feed
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-success">
                <span className="size-1.5 animate-pulse rounded-full bg-success" />
                Live
              </span>
            </span>
          </PageHeader.Title>
        </PageHeader.Content>
        {(forced !== "loading" || headerActions) && (
          <PageHeader.Actions>
            {forced !== "loading" && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-base"
                onClick={() => navigate("/detection-feed/dismissed")}
              >
                <Trash2 className="size-3.5" />
                Dismissed ({dismissedIds.size + MOCK_DISMISSED.length})
              </Button>
            )}
            {headerActions}
          </PageHeader.Actions>
        )}
      </PageHeader>

      {/* ── KPI cards ───────────────────────────────────────────────────── */}
      <KpiGrid cols={6}>
        {KPI_CONFIGS.map((cfg) => (
          <KpiCard
            key={cfg.key}
            label={cfg.label}
            value={cfg.getValue(allEvents.filter((e) => e.status !== "dismissed"))}
            sub={cfg.sub}
            tone={cfg.accent}
            active={cfg.key !== "all" && kpiFilter === cfg.key}
            onClick={() => handleKpiClick(cfg.key)}
          />
        ))}
      </KpiGrid>

      {/* ── Date preset row ─────────────────────────────────────────────── */}
      <DateRangeBar
        presets={DATE_PRESETS}
        active={datePreset}
        onSelect={(k) => { setDatePreset(k as DatePreset); if (k !== "custom") { setDateFrom(""); setDateTo(""); } }}
        customFrom={dateFrom}
        customTo={dateTo}
        onCustomChange={(f, t) => { setDateFrom(f); setDateTo(t); }}
        onCustomApply={(f, t) => { setDateFrom(f); setDateTo(t); }}
        onCustomReset={() => { setDatePreset("all"); setDateFrom(""); setDateTo(""); }}
        onClear={
          datePreset !== "all" || dateFrom || dateTo
            ? () => { setDatePreset("all"); setDateFrom(""); setDateTo(""); }
            : undefined
        }
      />

      {/* ── Filter panel ─────────────────────────────────────────────────── */}
      <FilterPanel
        filters={filters}
        onChange={setFilters}
        search={search}
        onSearchChange={setSearch}
        datePreset={datePreset}
        dateFrom={dateFrom}
        dateTo={dateTo}
        additionalActiveCount={kpiFilter !== "all" ? 1 : 0}
      />

      {/* ── Feed header ──────────────────────────────────────────────────── */}
      <div data-slot="detection-feed-page-list-header" className="flex items-center justify-between px-1">
        <p className="text-base text-muted-foreground">
          <strong className="text-foreground">{visibleEvents.length}</strong> events match current
          filters · {pendingCount} pending
          {(hasActiveFilters || datePreset !== "all") && (
            <Button
              variant="link"
              onClick={() => {
                setFilters(EMPTY_FILTERS);
                setKpiFilter("all");
                setSearch("");
                setDatePreset("all");
                setDateFrom("");
                setDateTo("");
              }}
              className="ml-2 h-auto p-0 text-base font-normal text-muted-foreground underline underline-offset-auto hover:text-primary-ink"
            >
              Clear all
            </Button>
          )}
        </p>
        <Popover open={sortOpen} onOpenChange={setSortOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-1.5">
              {SORT_OPTIONS.find((o) => o.key === sort)?.label}
              <ChevronDown className="size-3.5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-1">
            {SORT_OPTIONS.map((o) => (
              <ItemButton variant="plain" key={o.key} onClick={() => { setSort(o.key); setSortOpen(false); }}
                className={cn("justify-between gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted", sort === o.key ? "text-primary-ink" : "text-foreground")}>
                {o.label}
                {sort === o.key && <Check className="size-3.5" />}
              </ItemButton>
            ))}
          </PopoverContent>
        </Popover>
      </div>

      {/* ── Event groups (forced states override the real list) ─────────── */}
      {forced === "loading" ? (
        layout === "table" ? <EventsTable {...tableProps} events={[]} isLoading /> : <SkeletonList />
      ) : forced === "error" ? (
        <ErrorState onRetry={onResolveForced} />
      ) : forced === "empty" || grouped.length === 0 ? (
        <div data-slot="detection-feed-page-empty" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-20 text-muted-foreground">
          <Search className="size-10 opacity-20" />
          <p className="text-sm">No events match the current filters.</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (forced === "empty") onResolveForced();
              setFilters(EMPTY_FILTERS);
              setKpiFilter("all");
              setSearch("");
              setDatePreset("all");
              setDateFrom("");
              setDateTo("");
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : layout === "table" ? (
        <>
          <EventsTable {...tableProps} events={listed} />
          <ListFooter
            mode={footerMode}
            loading={loadingOlder}
            onLoadOlder={loadOlder}
          />
        </>
      ) : (
        <>
          {grouped.map((group) => (
            <div data-slot="detection-feed-page-group" key={group.key} className="space-y-2.5">
              <div className="flex items-center gap-2.5 border-b border-border pb-2">
                <span className="text-base font-bold text-foreground">
                  {group.label} · {group.date}
                </span>
                <span className="text-sm text-muted-foreground">{group.events.length} events</span>
              </div>
              {group.events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  selected={selectedIds.has(event.id)}
                  onSelect={toggleSelect}
                  onOpen={setDrawerEventId}
                  onEscalate={setEscalateEventId}
                  onDismiss={setDismissEventId}
                  onLink={openLinkModal}
                  onViewCase={() => {
                    const caseId = eventCaseMap[event.id];
                    navigate(caseId ? `/incidents/${caseId}` : "/incidents");
                  }}
                />
              ))}
            </div>
          ))}
          <ListFooter
            mode={footerMode}
            loading={loadingOlder}
            onLoadOlder={loadOlder}
          />
        </>
      )}

      {/* ── Selection bar ────────────────────────────────────────────────── */}
      <SelectionBar
        count={selectedIds.size}
        onClear={() => setSelectedIds(new Set())}
        onDismissAll={() => setDismissEventId("__batch__")}
        onExportAll={() =>
          toast.success(`Exporting ${selectedIds.size} clip${selectedIds.size > 1 ? "s" : ""}`, {
            description: "Selected event clips are being prepared.",
          })
        }
        onLinkAll={() => {
          const selectedArr = allEvents.filter((e) => selectedIds.has(e.id));
          const sites = [...new Set(selectedArr.map((e) => e.site))];
          if (sites.length > 1) {
            toast.error("Multiple sites selected", {
              description: "Events in one case must be from the same site.",
            });
            return;
          }
          const first = selectedArr[0];
          if (!first) return;
          setLinkModalEventIds([...selectedIds]);
          setLinkModalSite({ site: first.site, siteDisplay: first.siteDisplay });
        }}
        onEscalateAll={() => {
          const selectedArr = allEvents.filter((e) => selectedIds.has(e.id));
          const sites = [...new Set(selectedArr.map((e) => e.site))];
          if (sites.length > 1) {
            toast.error("Multiple sites selected", {
              description: "Events in one case must be from the same site.",
            });
            return;
          }
          setEscalateEventId("__batch__");
        }}
      />

      {/* ── Drawer ───────────────────────────────────────────────────────── */}
      <EventDrawer
        event={drawerEvent}
        open={drawerEventId !== null}
        onClose={() => setDrawerEventId(null)}
        onEscalate={() => drawerEvent && setEscalateEventId(drawerEvent.id)}
        onDismiss={() => drawerEvent && setDismissEventId(drawerEvent.id)}
        onLink={() => drawerEvent && openLinkModal(drawerEvent.id)}
        onExportClip={() => drawerEvent && exportClip(drawerEvent)}
      />

      {/* ── Escalate modal ───────────────────────────────────────────────── */}
      <EscalateModal
        event={escalateEvent}
        bulkCount={escalateEventId === "__batch__" ? selectedIds.size : undefined}
        open={escalateEventId !== null}
        onClose={() => setEscalateEventId(null)}
        onConfirm={confirmEscalate}
      />

      {/* ── Dismiss modal ────────────────────────────────────────────────── */}
      <DismissModal
        event={dismissEvent}
        bulkCount={dismissEventId === "__batch__" ? selectedIds.size : undefined}
        open={dismissEventId !== null}
        onClose={() => setDismissEventId(null)}
        onConfirm={confirmDismiss}
      />

      {/* ── Link to case modal ───────────────────────────────────────────── */}
      <LinkCaseModal
        eventIds={linkModalEventIds}
        eventSite={linkModalSite.site}
        eventSiteDisplay={linkModalSite.siteDisplay}
        open={linkModalEventIds.length > 0}
        onClose={() => setLinkModalEventIds([])}
        onConfirm={confirmLink}
      />
    </div>
  );
}
