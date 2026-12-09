import * as React from "react";
import { toast } from "sonner";
import {
  BriefcaseBusiness,
  Calendar,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  CircleAlert,
  FileDown,
  History,
  Link2,
  MapPin,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  UserCog,
  UserRound,
  Video,
} from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Label } from "@accel/ui/components/ui/label";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { Textarea } from "@accel/ui/components/ui/textarea";
import { DescriptionItem, DescriptionList } from "@accel/ui/components/shared/DescriptionList";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { DetectionEvent, Severity } from "@/types/detection";
import { eventImage } from "@/mocks/detectionImages";
import type { CaseStatus, IncidentCase } from "@/types/incidents";
import type { AnyEntity } from "@/types/entities";
import { MOCK_EVENTS } from "@/mocks/detectionFeed";
import { ENTITY_PROFILES } from "@/mocks/entities";
import { CaseStatusBadge } from "@/pages/incident-cases/shared";
import { ALERTS, ASSIGNEES, CASE_STATUS_LABEL, DATE_PRESETS, ME, SEV_OPTION_STYLES, SEVERITY_OPTIONS, SITES } from "./data";
import { useMobileStore } from "./store";
import { AppSheet, BIG, DetectionRow, DetectionSheet, MediaThumb, HeaderSearchButton, MultiPickDropdown, PickDropdown, ScreenHeader, SearchRow, SeverityBadge, UpdateCaseMenu } from "./parts";
import { EntitySheet } from "./EntitySheet";
import { DateGroup } from "./AlertsScreen";
import { useDevice } from "./DeviceFrame";
import type { ForcedState } from "./StateTester";

/* The mobile Cases tab follows the web Incident Cases module (src/pages/incident-cases):
   the same six KPIs, date range, search, severity and site filters, sort, the same
   case facts on each card, and on the detail screen the case drawer's sections and its
   Update Case menu (Change Status, Reassign, Link Incidents, Edit Case, Delete Case)
   plus Export PDF. */

type Kpi = "all" | "open" | "in-review" | "action-taken" | "closed" | "critical";
type DatePreset = (typeof DATE_PRESETS)[number]["key"] | "custom";
type Sort = "newest" | "oldest" | "duration";

const KPIS: { key: Kpi; label: string; dot: string; count: (c: IncidentCase[]) => number }[] = [
  { key: "all", label: "Total Cases", dot: "bg-primary", count: (c) => c.length },
  { key: "open", label: "Open", dot: "bg-info", count: (c) => c.filter((x) => x.status === "open").length },
  { key: "in-review", label: "In Review", dot: "bg-severity-medium", count: (c) => c.filter((x) => x.status === "in-review").length },
  { key: "action-taken", label: "Action Taken", dot: "bg-violet", count: (c) => c.filter((x) => x.status === "action-taken").length },
  { key: "closed", label: "Closed", dot: "bg-success", count: (c) => c.filter((x) => x.status === "closed").length },
  { key: "critical", label: "Critical", dot: "bg-severity-critical", count: (c) => c.filter((x) => x.severity === "critical").length },
];
const SORTS: { key: Sort; label: string }[] = [
  { key: "newest", label: "Newest First" },
  { key: "oldest", label: "Oldest First" },
  { key: "duration", label: "Longest Duration" },
];
const SEVERITY_STRIPE: Record<Severity, string> = {
  critical: "border-l-severity-critical",
  medium: "border-l-severity-medium",
  low: "border-l-severity-low",
};
const STATUS_OPTIONS: { value: CaseStatus; label: string; desc: string }[] = [
  { value: "open", label: "Open", desc: "Awaiting initial review" },
  { value: "in-review", label: "In Review", desc: "Investigation in progress" },
  { value: "action-taken", label: "Action Taken", desc: "Remediation steps completed" },
  { value: "closed", label: "Closed", desc: "Case resolved and archived" },
];

const isoOf = (c: IncidentCase) => c.createdAt.slice(0, 10);
const durationMs = (c: IncidentCase) => new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime();

/* ─── List ─────────────────────────────────────────────────────────────── */

export function CasesScreen({
  forced,
  selectedId,
  onOpen,
  onNew,
  onRetry,
}: {
  forced: ForcedState;
  selectedId: string | null;
  onOpen: (id: string) => void;
  onNew: () => void;
  onRetry: () => void;
}) {
  const cases = useMobileStore((s) => s.cases);
  const [kpi, setKpi] = React.useState<Kpi>("all");
  const [datePreset, setDatePreset] = React.useState<DatePreset>("all");
  const [custom, setCustom] = React.useState({ from: "", to: "" });
  const [query, setQuery] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [severities, setSeverities] = React.useState<string[]>([]);
  const [sites, setSites] = React.useState<string[]>([]);
  const [sort, setSort] = React.useState<Sort>("newest");
  const [sheet, setSheet] = React.useState(false);

  const all = forced === "empty" ? [] : cases;
  const customValid = !!custom.from && !!custom.to && custom.from <= custom.to;
  const range = datePreset === "custom" ? (customValid ? custom : { from: "", to: "" }) : (DATE_PRESETS.find((p) => p.key === datePreset) ?? DATE_PRESETS[0]);
  const dateLabel = datePreset === "custom" ? (customValid ? `${custom.from} – ${custom.to}` : "Custom date") : (DATE_PRESETS.find((p) => p.key === datePreset)?.label ?? "All time");
  const sheetCount = severities.length + sites.length + (datePreset !== "all" ? 1 : 0);
  const activeCount = sheetCount + (kpi !== "all" ? 1 : 0) + (query.trim() ? 1 : 0);
  const clearAll = () => {
    setKpi("all");
    setDatePreset("all");
    setCustom({ from: "", to: "" });
    setQuery("");
    setSeverities([]);
    setSites([]);
  };

  const q = query.trim().toLowerCase();
  const shown = all
    .filter((c) => {
      if (kpi === "critical" && c.severity !== "critical") return false;
      if (kpi !== "all" && kpi !== "critical" && c.status !== kpi) return false;
      if (severities.length && !severities.includes(c.severity)) return false;
      if (sites.length && !sites.includes(c.site)) return false;
      if (range.from && (isoOf(c) < range.from || isoOf(c) > range.to)) return false;
      return !q || [c.id, c.title, c.siteDisplay, c.assignedTo.name].some((t) => t.toLowerCase().includes(q));
    })
    .sort((a, b) => (sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : sort === "duration" ? durationMs(b) - durationMs(a) : b.createdAt.localeCompare(a.createdAt)));

  return (
    <div data-slot="mobile-cases-page" className="flex h-full flex-col">
      <ScreenHeader
        title="Incident Cases"
        actions={
          <>
            <Button onClick={onNew} aria-label="Raise a new case" className="h-9 rounded-full px-3 text-sm">
              <Plus className="size-4" /> New
            </Button>
            <HeaderSearchButton open={searchOpen} active={!!query} label="Search cases" onToggle={() => setSearchOpen((o) => !o)} />
          </>
        }
      />

      {searchOpen && (
        <SearchRow
          slot="mobile-cases-page-search"
          value={query}
          onChange={setQuery}
          placeholder="Search by case ID, title, site or owner…"
          label="Search cases"
          onCancel={() => { setQuery(""); setSearchOpen(false); }}
        />
      )}

      <div data-slot="mobile-cases-page-list" className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        {/* The web module's six KPI cards as one 3 × 2 stat card. Tap to filter. */}
        <div data-slot="mobile-cases-page-kpis" role="group" aria-label="Case counts" className="mt-3 grid grid-cols-3 overflow-hidden rounded-2xl border border-border bg-card">
          {KPIS.map((k, i) => {
            const on = k.key !== "all" && kpi === k.key;
            return (
              <ItemButton
                key={k.key}
                variant="plain"
                selected={on}
                onClick={() => setKpi(k.key === "all" || k.key === kpi ? "all" : k.key)}
                aria-label={`${k.label}: ${forced === "loading" ? "loading" : k.count(all)}${k.key === "all" ? "" : on ? ", filtering" : ", tap to filter"}`}
                className={cn("flex-col items-start gap-1 rounded-none border-border px-3.5 py-3 transition-colors active:bg-muted", i < 3 && "border-b", i % 3 !== 2 && "border-r", on && "bg-primary/10")}
              >
                <span data-slot="mobile-cases-page-kpi-label" className="flex items-center gap-1.5 truncate text-xs font-medium text-muted-foreground">
                  <span data-slot="mobile-cases-page-kpi-dot" className={cn("size-1.5 shrink-0 rounded-full", k.dot)} />
                  {k.label}
                </span>
                <span data-slot="mobile-cases-page-kpi-value" className={cn("text-xl leading-none font-semibold tabular-nums", on ? "text-primary-ink" : "text-foreground")}>
                  {forced === "loading" ? "–" : k.count(all)}
                </span>
              </ItemButton>
            );
          })}
        </div>

        {/* The web module's date bar and filter panel (search, severity, site) open as one sheet on a phone. */}
        <ItemButton variant="outline" onClick={() => setSheet(true)} className="mt-2 min-h-12 gap-2.5 rounded-xl px-3.5">
          <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" />
          <span data-slot="mobile-cases-page-filters-label" className="text-md font-semibold text-foreground">Filters</span>
          {sheetCount > 0 && (
            <span data-slot="mobile-cases-page-filters-count" className="rounded-full bg-primary-fill px-2 py-px text-xs font-semibold text-primary-foreground">{sheetCount} active</span>
          )}
          <span data-slot="mobile-cases-page-filters-showing" className="ml-auto truncate text-sm text-muted-foreground">
            Showing: <strong data-slot="mobile-cases-page-filters-range" className="font-semibold text-foreground">{dateLabel}</strong>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </ItemButton>

        <div data-slot="mobile-cases-page-toolbar" className="flex min-h-8 items-center gap-2 pt-3 pb-1 text-sm text-muted-foreground">
          <span data-slot="mobile-cases-page-count">
            <strong className="text-foreground">{shown.length}</strong> case{shown.length === 1 ? "" : "s"} match current filters
          </span>
          {activeCount > 0 && (
            <Button variant="link" onClick={clearAll} className="h-auto p-0 text-sm text-muted-foreground underline hover:text-primary-ink">Clear all</Button>
          )}
          <span data-slot="mobile-cases-page-sort" className="ml-auto shrink-0 text-xs">{SORTS.find((s) => s.key === sort)?.label}</span>
        </div>

        {forced === "loading" ? (
          <div data-slot="mobile-cases-page-loading" aria-busy="true" aria-label="Loading cases" className="flex flex-col gap-2.5 pt-1">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-32 rounded-2xl" />
            ))}
          </div>
        ) : forced === "error" ? (
          <EmptyState
            icon={CircleAlert}
            title="Couldn't load incident cases"
            description="Check your connection and try again."
            action={<Button variant="outline" onClick={onRetry} className="h-10 rounded-xl px-4"><RotateCw className="size-4" /> Try again</Button>}
            className="py-16"
          />
        ) : all.length === 0 ? (
          <EmptyState
            icon={BriefcaseBusiness}
            title="No incident cases yet"
            description="When AI flags a security incident, the case appears here for triage."
            action={<Button onClick={onNew} className="h-10 rounded-xl px-4"><Plus className="size-4" /> Raise a case</Button>}
            className="py-16"
          />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={BriefcaseBusiness}
            title="No cases match the current filters."
            action={<Button variant="outline" onClick={clearAll} className="h-10 rounded-xl px-4">Clear filters</Button>}
            className="py-16"
          />
        ) : (
          <ul data-slot="mobile-cases-page-items" className="flex flex-col gap-2.5 pt-1">
            {shown.map((c) => (
              <li key={c.id} data-slot="mobile-cases-page-item">
                <CaseCard c={c} selected={selectedId === c.id} onOpen={() => onOpen(c.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <AppSheet
        open={sheet}
        onOpenChange={setSheet}
        animated={false}
        title="Filter cases"
        footer={
          <div data-slot="mobile-cases-page-filter-actions" className="flex w-full gap-2">
            <Button
              variant="outline"
              disabled={sheetCount === 0}
              onClick={() => { setDatePreset("all"); setCustom({ from: "", to: "" }); setSeverities([]); setSites([]); }}
              className={cn(BIG, "flex-1")}
            >
              Clear
            </Button>
            <Button onClick={() => setSheet(false)} className={cn(BIG, "flex-1")}>
              Show {shown.length} case{shown.length === 1 ? "" : "s"}
            </Button>
          </div>
        }
      >
        <div data-slot="mobile-cases-page-filter-groups" className="flex flex-col gap-5">
          <DateGroup preset={datePreset} onPreset={setDatePreset} custom={custom} onCustom={setCustom} />
          <MultiPickDropdown id="mobile-cases-filter-severity" label="Severity" placeholder="All severities" options={SEVERITY_OPTIONS} value={severities} onChange={setSeverities} />
          <MultiPickDropdown id="mobile-cases-filter-site" label="Site" placeholder="All sites" options={SITES} value={sites} onChange={setSites} />
          <div data-slot="mobile-cases-page-sort-group" className="flex flex-col gap-2">
            <p data-slot="mobile-cases-page-sort-label" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">Sort by</p>
            <PickDropdown ariaLabel="Sort cases" value={sort} onChange={(v) => setSort(v as Sort)} options={SORTS.map((o) => ({ value: o.key, label: o.label }))} />
          </div>
        </div>
      </AppSheet>
    </div>
  );
}

/** One row of the web cases table as a card: severity stripe, ID and badges, title, site with assignee and events, then the created date and time. */
function CaseCard({ c, selected, onOpen }: { c: IncidentCase; selected: boolean; onOpen: () => void }) {
  /* createdAtDisplay is "19 May 2026, 11:48". */
  const [createdDate, createdTime] = c.createdAtDisplay.split(", ");
  return (
    <ItemButton variant="outline" selected={selected} onClick={onOpen} className={cn("flex-col items-stretch gap-1.5 rounded-2xl border-l-[3px] p-3.5 active:scale-[0.99]", SEVERITY_STRIPE[c.severity])}>
      <span data-slot="mobile-case-card-top" className="flex items-center gap-1.5">
        <span data-slot="mobile-case-card-id" className="font-mono text-xs text-muted-foreground">{c.id}</span>
        <span data-slot="mobile-case-card-badges" className="ml-auto flex items-center gap-1.5">
          <SeverityBadge severity={c.severity} />
          <CaseStatusBadge status={c.status} />
        </span>
      </span>
      <span data-slot="mobile-case-card-title" className="line-clamp-2 text-md leading-snug font-semibold text-foreground">{c.title}</span>
      {/* Site on the left; assignee and event count on the right. */}
      <span data-slot="mobile-case-card-meta" className="flex min-w-0 items-center gap-3 text-sm">
        <span data-slot="mobile-case-card-site" className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span data-slot="mobile-case-card-site-name" className="truncate">{c.siteDisplay}</span>
        </span>
        <span data-slot="mobile-case-card-owner" className="ml-auto inline-flex shrink-0 items-center gap-1.5">
          <span data-slot="mobile-case-card-assignee" className="text-foreground">{c.assignedTo.name === ME.name ? "You" : c.assignedTo.name}</span>
          <span data-slot="mobile-case-card-sep" aria-hidden className="text-muted-foreground">·</span>
          <span data-slot="mobile-case-card-events" className="text-muted-foreground">{c.incidentIds.length} event{c.incidentIds.length === 1 ? "" : "s"}</span>
        </span>
      </span>
      {/* Created date and time, as on the Detection Feeds card. */}
      <span data-slot="mobile-case-card-footer" className="mt-0.5 flex items-center gap-3 border-t border-border pt-2.5 text-xs text-muted-foreground tabular-nums">
        <span data-slot="mobile-case-card-date" className="inline-flex items-center gap-1.5">
          <Calendar className="size-3 shrink-0" aria-hidden /> {createdDate}
        </span>
        {createdTime && (
          <span data-slot="mobile-case-card-time" className="inline-flex items-center gap-1.5">
            <Clock className="size-3 shrink-0" aria-hidden /> {createdTime}
          </span>
        )}
      </span>
    </ItemButton>
  );
}

/* ─── Detail ───────────────────────────────────────────────────────────── */

type Sheet = null | "status" | "reassign" | "link" | "edit" | "delete";

/* `onOpenAlert` stays in the props for MobileApp; the Linked Alerts section was removed on request. */
export function CaseDetail({ caseId, onBack }: { caseId: string; onBack?: () => void; onOpenAlert?: (alertId: string) => void }) {
  const c = useMobileStore((s) => s.cases.find((x) => x.id === caseId));
  const alerts = useMobileStore((s) => s.alerts);
  const { setCaseStatus, reassignCase, editCase, linkEvents, deleteCase } = useMobileStore.getState();
  const { layout } = useDevice();
  const [sheet, setSheet] = React.useState<Sheet>(null);
  const [areaFilter, setAreaFilter] = React.useState("all");
  const [cameraFilter, setCameraFilter] = React.useState("all");
  /* Sheet drafts */
  const [pickStatus, setPickStatus] = React.useState<CaseStatus>("open");
  const [pickPerson, setPickPerson] = React.useState(ASSIGNEES[0].id);
  const [personQuery, setPersonQuery] = React.useState("");
  const [role, setRole] = React.useState("all");
  const [eventQuery, setEventQuery] = React.useState("");
  const [pickEvents, setPickEvents] = React.useState<string[]>([]);
  const [draft, setDraft] = React.useState({ title: "", severity: "medium" as Severity, notes: "" });
  const [titleErr, setTitleErr] = React.useState<string | null>(null);
  const [openEvent, setOpenEvent] = React.useState<DetectionEvent | null>(null);
  const [openEntity, setOpenEntity] = React.useState<AnyEntity | null>(null);

  if (!c) {
    return (
      <div data-slot="mobile-case-detail-page" className="flex h-full flex-col bg-background">
        <ScreenHeader title="Case" onBack={onBack} backLabel="Cases" large={false} />
        <EmptyState icon={CircleAlert} title="Case not found." className="py-16" />
      </div>
    );
  }

  const isActive = c.status === "open" || c.status === "in-review";
  const linkedAlerts = ALERTS.filter((a) => alerts[a.id]?.caseId === c.id);
  const events = MOCK_EVENTS.filter((e) => c.incidentIds.includes(e.id));
  const areas = [...new Set(events.map((e) => e.areaDisplay))];
  const cameras = [...new Set(events.map((e) => e.camera))];
  const filteredEvents = events.filter((e) => (areaFilter === "all" || e.areaDisplay === areaFilter) && (cameraFilter === "all" || e.camera === cameraFilter));
  const entityIds = [...new Set(events.flatMap((e) => [e.assetId, e.personId, e.vehicleId].filter((x): x is string => !!x)))];
  const linkable = MOCK_EVENTS.filter((e) => e.site === c.site && !c.incidentIds.includes(e.id));
  const eq = eventQuery.trim().toLowerCase();
  const linkableShown = eq ? linkable.filter((e) => [e.id, e.typeLabel, e.areaDisplay, e.camera].some((t) => t.toLowerCase().includes(eq))) : linkable;
  const pq = personQuery.trim().toLowerCase();
  const people = ASSIGNEES.filter((a) => (role === "all" || a.role === role) && (!pq || `${a.name} ${a.id} ${a.role ?? ""}`.toLowerCase().includes(pq)));
  const close = () => setSheet(null);

  const compact = layout === "compact";
  const heroEvent = events.find((e) => eventImage(e.id)) ?? events[0];
  const heroImage = heroEvent ? eventImage(heroEvent.id) : linkedAlerts[0]?.image;
  const hero = (
    <MediaThumb src={heroImage} alt={heroEvent ? `Frame from ${heroEvent.camera}` : `${c.title}`} className={cn("w-full shrink-0", compact ? "aspect-[4/3]" : "aspect-video rounded-2xl")}>
      <span data-slot="mobile-case-detail-scrim" className="absolute inset-0 bg-gradient-to-t from-scrim/80 via-transparent to-scrim/40" />
      {compact && onBack && (
        <Button
          variant="secondary"
          size="icon-lg"
          onClick={onBack}
          aria-label="Back to cases"
          className="absolute top-[calc(var(--safe-top)+0.25rem)] left-3 size-10 rounded-full bg-scrim/60 text-media-foreground backdrop-blur hover:bg-scrim/80"
        >
          <ChevronLeft className="size-6" />
        </Button>
      )}
      <span data-slot="mobile-case-detail-hero-bar" className="absolute inset-x-3 bottom-3 flex items-center gap-2">
        <span data-slot="mobile-case-detail-hero-id" className="inline-flex items-center gap-1 rounded-full bg-scrim/60 px-2.5 py-1 font-mono text-xs font-medium text-media-foreground backdrop-blur">
          <BriefcaseBusiness className="size-3.5" /> {c.id}
        </span>
        {heroEvent && (
          <span data-slot="mobile-case-detail-hero-camera" className="ml-auto inline-flex items-center gap-1 rounded-full bg-scrim/60 px-2.5 py-1 text-xs font-medium text-media-foreground backdrop-blur">
            <Video className="size-3.5" /> {heroEvent.camera}
            {cameras.length > 1 && ` +${cameras.length - 1}`}
          </span>
        )}
      </span>
    </MediaThumb>
  );

  return (
    <div data-slot="mobile-case-detail-page" className="flex h-full flex-col bg-background">
      {!compact && <ScreenHeader title="Incident case" onBack={onBack} backLabel="Cases" large={false} />}

      <div data-slot="mobile-case-detail-page-scroll" className="min-h-0 flex-1 overflow-y-auto">
        {compact ? hero : <div data-slot="mobile-case-detail-page-hero" className="px-5 pt-4">{hero}</div>}

        <div data-slot="mobile-case-detail-page-body" className={cn("flex flex-col gap-5 py-4", compact ? "px-4" : "px-5")}>
          {/* Same headline as the alert screen: badges, title, then place and time facts. */}
          <div data-slot="mobile-case-detail-page-headline" className="flex flex-col gap-2 border-b border-border pb-4">
            <div data-slot="mobile-case-detail-page-badges" className="flex flex-wrap items-center gap-1.5">
              <SeverityBadge severity={c.severity} />
              <CaseStatusBadge status={c.status} />
            </div>
            <h2 data-slot="mobile-case-detail-page-title" className="text-xl leading-snug font-bold text-foreground">{c.title}</h2>
            <div data-slot="mobile-case-detail-page-facts" className="flex flex-col gap-1.5 text-sm text-muted-foreground">
              <span data-slot="mobile-case-detail-page-fact" className="inline-flex items-center gap-1.5"><MapPin className="size-4" /> {c.siteDisplay} · {c.id}</span>
              <span data-slot="mobile-case-detail-page-fact" className="inline-flex items-center gap-1.5"><Clock className="size-4" /> Opened {c.createdAtDisplay} · updated {c.updatedAtDisplay.split(", ").pop()}</span>
            </div>
          </div>

          <DetailSection slot="details" icon={<ClipboardList className="size-4 text-primary-ink" />} title="Case Details">
            <DescriptionList className="grid-cols-2 gap-x-4 rounded-2xl border border-border bg-card p-4">
              <DescriptionItem label="Status"><CaseStatusBadge status={c.status} /></DescriptionItem>
              <DescriptionItem label="Severity"><SeverityBadge severity={c.severity} /></DescriptionItem>
              <DescriptionItem label="Assigned To" className="col-span-2">
                <span className="inline-flex items-baseline gap-2">
                  {c.assignedTo.name}
                  <span className="font-mono text-xs text-muted-foreground">{c.assignedTo.id}</span>
                </span>
              </DescriptionItem>
              <DescriptionItem label="Site">{c.siteDisplay}</DescriptionItem>
              <DescriptionItem label="Incidents">{c.incidentIds.length} linked</DescriptionItem>
              <DescriptionItem label="Created">{c.createdAtDisplay}</DescriptionItem>
              <DescriptionItem label="Updated">{c.updatedAtDisplay}</DescriptionItem>
            </DescriptionList>
          </DetailSection>

          {c.notes && (
            <DetailSection slot="notes" icon={<StickyNote className="size-4 text-severity-medium" />} title="Case Notes">
              <div data-slot="mobile-case-detail-page-notes" className="rounded-2xl border border-severity-medium/25 bg-severity-medium/15 p-4 text-md leading-relaxed text-foreground">{c.notes}</div>
            </DetailSection>
          )}

          {entityIds.length > 0 && (
            <DetailSection slot="entities" title="Entities Involved" badge={<CountChip n={entityIds.length} />}>
              <div data-slot="mobile-case-detail-page-entities" className="flex flex-col gap-2">
                {entityIds.map((id) => { const ent = ENTITY_PROFILES[id] as AnyEntity | undefined; return <EntityRow key={id} id={id} entity={ent} onOpen={ent ? () => setOpenEntity(ent) : undefined} />; })}
              </div>
            </DetailSection>
          )}


          {/* Same card as the Alerts list, no thumbnail; tap one to view it. */}
          <DetailSection
            slot="incidents"
            title={`Linked Incidents (${events.length})`}
            badge={events.length > 0 ? <span data-slot="mobile-case-detail-page-incidents-hint" className="text-xs text-muted-foreground">{filteredEvents.length !== events.length ? `Showing ${filteredEvents.length}` : "Tap to view"}</span> : undefined}
          >
            {events.length > 1 && (
              <div data-slot="mobile-case-detail-page-incident-filters" className="grid grid-cols-2 gap-2">
                <PickDropdown ariaLabel="Filter by area" value={areaFilter} onChange={setAreaFilter} options={[{ value: "all", label: "All areas" }, ...areas.map((a) => ({ value: a, label: a }))]} />
                <PickDropdown ariaLabel="Filter by camera" value={cameraFilter} onChange={setCameraFilter} options={[{ value: "all", label: "All cameras" }, ...cameras.map((x) => ({ value: x, label: x }))]} />
              </div>
            )}
            {events.length === 0 ? (
              <div data-slot="mobile-case-detail-page-incidents-empty" className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-10 text-muted-foreground">
                <Link2 className="size-7 opacity-20" />
                <p className="text-md">No incidents linked yet.</p>
                {isActive && <Button variant="ghost" onClick={() => { setPickEvents([]); setEventQuery(""); setSheet("link"); }} className="h-10 rounded-xl">Link incidents</Button>}
              </div>
            ) : filteredEvents.length === 0 ? (
              <div data-slot="mobile-case-detail-page-incidents-none" className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-8 text-muted-foreground">
                <p className="text-md">No incidents match this filter.</p>
                <Button variant="ghost" onClick={() => { setAreaFilter("all"); setCameraFilter("all"); }} className="h-10 rounded-xl">Clear filters</Button>
              </div>
            ) : (
              <div data-slot="mobile-case-detail-page-incidents" className="flex flex-col gap-2">
                {filteredEvents.map((e) => (
                  <DetectionRow key={e.id} event={e} onOpen={() => setOpenEvent(e)} />
                ))}
              </div>
            )}
          </DetailSection>

          <DetailSection slot="activity" icon={<History className="size-4 text-muted-foreground" />} title="Case Activity">
            {c.activity.length === 0 ? (
              <p data-slot="mobile-case-detail-page-activity-empty" className="rounded-2xl border border-dashed border-border py-8 text-center text-md text-muted-foreground">No activity recorded yet.</p>
            ) : (
              <ol data-slot="mobile-case-detail-page-timeline" className="relative flex flex-col gap-4 border-l-2 border-border pl-4">
                {c.activity.map((act) => (
                  <li key={act.id} data-slot="mobile-case-detail-page-event" className="relative flex flex-col">
                    <span data-slot="mobile-case-detail-page-event-dot" className="absolute top-1.5 -left-[23px] size-3 rounded-full border-2 border-background bg-primary" />
                    <span data-slot="mobile-case-detail-page-event-title" className="text-md text-foreground">{act.title}</span>
                    {act.description && <span data-slot="mobile-case-detail-page-event-text" className="text-sm text-muted-foreground">{act.description}</span>}
                    <span data-slot="mobile-case-detail-page-event-time" className="text-sm text-muted-foreground tabular-nums">{act.timestampDisplay}</span>
                  </li>
                ))}
              </ol>
            )}
          </DetailSection>
        </div>
      </div>

      <DetectionSheet event={openEvent} onClose={() => setOpenEvent(null)} />
      <EntitySheet entity={openEntity} onClose={() => setOpenEntity(null)} />

      {/* The case drawer's footer: the Update Case menu (as on desktop), Export PDF. */}
      <div data-slot="mobile-case-detail-page-actions" className="flex shrink-0 items-center gap-2 border-t border-border bg-background/90 px-4 pt-3 pb-[max(var(--safe-bottom),0.75rem)] backdrop-blur-xl">
        <UpdateCaseMenu
          className="flex-1"
          groups={[
            {
              label: "Manage",
              items: [
                { icon: RefreshCw, label: "Change Status", onSelect: () => { setPickStatus(c.status); setSheet("status"); } },
                { icon: UserCog, label: "Reassign", disabled: !isActive, onSelect: () => { setPickPerson(c.assignedTo.id); setPersonQuery(""); setRole("all"); setSheet("reassign"); } },
                { icon: Link2, label: "Link Incidents", disabled: !isActive, onSelect: () => { setPickEvents([]); setEventQuery(""); setSheet("link"); } },
              ],
            },
            {
              label: "Case",
              items: [
                { icon: Pencil, label: "Edit Case", onSelect: () => { setDraft({ title: c.title, severity: c.severity, notes: c.notes }); setTitleErr(null); setSheet("edit"); } },
                { icon: Trash2, label: "Delete Case", danger: true, onSelect: () => setSheet("delete") },
              ],
            },
          ]}
        />
        <Button variant="outline" onClick={() => toast.success("Exporting PDF", { description: `${c.id}_case_report.pdf` })} className={cn(BIG, "flex-1")}>
          <FileDown className="size-5" /> Export PDF
        </Button>
      </div>

      <AppSheet
        open={sheet === "status"}
        onOpenChange={(o) => !o && close()}
        title="Change Case Status"
        description="Select the new status for this incident case."
        footer={
          <Button disabled={pickStatus === c.status} onClick={() => { setCaseStatus(c.id, pickStatus); close(); toast.success("Status updated", { description: `Case ${c.id} is now ${CASE_STATUS_LABEL[pickStatus]}.` }); }} className={cn(BIG, "w-full")}>
            Update Status
          </Button>
        }
      >
        <div data-slot="mobile-case-detail-page-statuses" role="radiogroup" aria-label="Status" className="flex flex-col gap-2">
          {STATUS_OPTIONS.map((o) => (
            <ItemButton key={o.value} role="radio" aria-checked={pickStatus === o.value} selected={pickStatus === o.value} variant="outline" onClick={() => setPickStatus(o.value)} className="min-h-14 gap-3 rounded-xl px-3.5 py-3">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-md font-semibold text-foreground">{o.label}</span>
                  {o.value === c.status && <StatusBadge tone="neutral" dot={false}>Current</StatusBadge>}
                </span>
                <span className="block text-sm text-muted-foreground">{o.desc}</span>
              </span>
              {pickStatus === o.value && <Check className="size-5 shrink-0 text-primary-ink" />}
            </ItemButton>
          ))}
        </div>
      </AppSheet>

      <AppSheet
        open={sheet === "reassign"}
        onOpenChange={(o) => !o && close()}
        title="Reassign Case"
        description="Transfer ownership to another team member."
        footer={
          <Button disabled={pickPerson === c.assignedTo.id} onClick={() => { const p = ASSIGNEES.find((a) => a.id === pickPerson)!; reassignCase(c.id, p.name); close(); toast.success("Case reassigned", { description: `${c.id} has been assigned to ${p.name}.` }); }} className={cn(BIG, "w-full")}>
            Reassign
          </Button>
        }
      >
        <div data-slot="mobile-case-detail-page-reassign" className="flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={personQuery} onChange={(e) => setPersonQuery(e.target.value)} placeholder="Search by name, user ID or role…" aria-label="Search people" className="h-12 rounded-xl pl-9 text-md" />
          </div>
          <SegmentedControl type="single" variant="outline" value={role} onValueChange={(v) => v && setRole(v)} aria-label="Filter by role" className="flex gap-2">
            {["all", "owner", "admin", "user"].map((r) => (
              <SegmentedControlItem key={r} value={r} className="h-9 rounded-full px-3.5 capitalize">{r}</SegmentedControlItem>
            ))}
          </SegmentedControl>
          {people.length === 0 ? (
            <p className="py-8 text-center text-md text-muted-foreground">No team members match.</p>
          ) : (
            <div role="radiogroup" aria-label="Team members" className="flex flex-col gap-1">
              {people.map((p) => (
                <ItemButton key={p.id} role="radio" aria-checked={pickPerson === p.id} selected={pickPerson === p.id} onClick={() => setPickPerson(p.id)} className="min-h-12 gap-3 rounded-xl px-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary-ink">{p.name[0]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-md text-foreground">{p.name === ME.name ? `${p.name} (you)` : p.name}</span>
                    <span className="block font-mono text-xs text-muted-foreground">{p.id}{p.role ? ` · ${p.role}` : ""}</span>
                  </span>
                  {p.id === c.assignedTo.id && <StatusBadge tone="neutral" dot={false}>Current</StatusBadge>}
                  {pickPerson === p.id && <Check className="size-5 shrink-0 text-primary-ink" />}
                </ItemButton>
              ))}
            </div>
          )}
        </div>
      </AppSheet>

      <AppSheet
        open={sheet === "link"}
        onOpenChange={(o) => !o && close()}
        title="Link New Incidents"
        description="Select incidents from the same site to add to this case."
        footer={
          <Button disabled={pickEvents.length === 0} onClick={() => { linkEvents(c.id, pickEvents); close(); toast.success(`${pickEvents.length} incident${pickEvents.length > 1 ? "s" : ""} linked`, { description: `Added to case ${c.id}.` }); }} className={cn(BIG, "w-full")}>
            Link {pickEvents.length || ""} Incident{pickEvents.length !== 1 ? "s" : ""}
          </Button>
        }
      >
        <div data-slot="mobile-case-detail-page-link" className="flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={eventQuery} onChange={(e) => setEventQuery(e.target.value)} placeholder="Search events..." aria-label="Search events" className="h-12 rounded-xl pl-9 text-md" />
          </div>
          {linkableShown.length === 0 ? (
            <p className="py-8 text-center text-md text-muted-foreground">{linkable.length === 0 ? `No other incidents at ${c.siteDisplay}.` : "No events match."}</p>
          ) : (
            <div role="listbox" aria-multiselectable aria-label="Incidents" className="flex flex-col gap-1">
              {linkableShown.slice(0, 40).map((e) => {
                const on = pickEvents.includes(e.id);
                return (
                  <ItemButton key={e.id} role="option" aria-selected={on} selected={on} onClick={() => setPickEvents((cur) => (on ? cur.filter((x) => x !== e.id) : [...cur, e.id]))} className="min-h-14 items-start gap-3 rounded-xl px-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5"><SeverityBadge severity={e.severity} /><span className="truncate text-md font-medium text-foreground">{e.typeLabel}</span></span>
                      <span className="mt-1 block font-mono text-xs text-muted-foreground">{e.id} · {e.areaDisplay} · {e.camera} · {e.time}</span>
                    </span>
                    {on && <Check className="mt-0.5 size-5 shrink-0 text-primary-ink" />}
                  </ItemButton>
                );
              })}
            </div>
          )}
        </div>
      </AppSheet>

      <AppSheet
        open={sheet === "edit"}
        onOpenChange={(o) => !o && close()}
        title="Edit Case"
        description="Update the case title, severity, and notes."
        footer={
          <Button
            onClick={() => {
              if (!draft.title.trim()) { setTitleErr("Provide a case title."); return; }
              editCase(c.id, { title: draft.title.trim(), severity: draft.severity, notes: draft.notes });
              close();
              toast.success("Case updated", { description: `${c.id} has been updated.` });
            }}
            className={cn(BIG, "w-full")}
          >
            Save Changes
          </Button>
        }
      >
        <div data-slot="mobile-case-detail-page-edit" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-case-title" className="text-md">Case Title</Label>
            <Input id="edit-case-title" value={draft.title} onChange={(e) => { setDraft({ ...draft, title: e.target.value }); setTitleErr(null); }} placeholder="Case title..." aria-invalid={!!titleErr} className="h-12 rounded-xl text-md" />
            {titleErr && <p className="text-sm text-destructive">{titleErr}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <span id="edit-case-severity" className="text-md font-medium text-foreground">Severity</span>
            <SegmentedControl type="single" value={draft.severity} onValueChange={(v) => v && setDraft({ ...draft, severity: v as Severity })} aria-labelledby="edit-case-severity" className="flex w-full gap-2 rounded-none bg-transparent p-0">
              {(["low", "medium", "critical"] as Severity[]).map((sev) => (
                <SegmentedControlItem key={sev} value={sev} className={cn("h-12 flex-1 rounded-xl border px-0 text-xs font-bold uppercase tracking-wider data-[state=on]:shadow-none", draft.severity === sev ? SEV_OPTION_STYLES[sev] : "border-input text-muted-foreground")}>
                  {sev}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-case-notes" className="text-md">Notes</Label>
            <Textarea id="edit-case-notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Add case notes..." rows={4} className="rounded-xl text-md" />
          </div>
        </div>
      </AppSheet>

      <AppSheet
        open={sheet === "delete"}
        onOpenChange={(o) => !o && close()}
        title="Delete Case"
        footer={
          <Button variant="destructive" onClick={() => { const id = c.id; deleteCase(id); close(); onBack?.(); toast.success("Case deleted", { description: `${id} has been permanently removed.` }); }} className={cn(BIG, "w-full")}>
            Delete Case
          </Button>
        }
      >
        <p data-slot="mobile-case-detail-page-delete" className="text-md leading-relaxed text-muted-foreground">
          Are you sure you want to delete <strong className="text-foreground">{c.title}</strong>? Its incident links go too; detection events stay.
        </p>
      </AppSheet>
    </div>
  );
}

/** A section of the case screen — the same heading style as the alert screen's sections. */
function DetailSection({ slot, icon, title, badge, children }: { slot: string; icon?: React.ReactNode; title: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section data-slot={`mobile-case-detail-page-${slot}-section`} className="flex flex-col gap-2.5">
      <div data-slot="mobile-case-detail-page-section-head" className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 data-slot="mobile-case-detail-page-heading" className="flex flex-1 items-center gap-1.5 text-md font-semibold text-foreground">
          {icon}
          {title}
        </h3>
        {badge}
      </div>
      {children}
    </section>
  );
}

function CountChip({ n }: { n: number }) {
  return <span data-slot="mobile-case-detail-page-count" className="rounded-full bg-muted px-2 py-px text-xs font-semibold text-muted-foreground">{n}</span>;
}

const ENTITY_KIND: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  person: { label: "Person", icon: UserRound },
  asset: { label: "Asset", icon: Package },
  vehicle: { label: "Vehicle", icon: Car },
};

/** An entity the linked incidents involve — styled like the alert screen's entity cards, one column. */
function EntityRow({ id, entity, onOpen }: { id: string; entity: AnyEntity | undefined; onOpen?: () => void }) {
  const kind = entity?.kind ?? (id.startsWith("PER-") ? "person" : id.startsWith("VEH-") ? "vehicle" : "asset");
  const k = ENTITY_KIND[kind] ?? ENTITY_KIND.asset;
  const Icon = k.icon;
  const subtitle = !entity
    ? "No profile on record"
    : entity.kind === "person"
      ? entity.name
      : entity.kind === "vehicle"
        ? [entity.vehicleType, entity.color, entity.plate].filter(Boolean).join(" · ")
        : `${entity.type} · ${entity.category}`;
  return (
    <ItemButton variant="outline" disabled={!onOpen} onClick={onOpen} aria-label={`${k.label} ${id} — view details`} className="min-h-14 items-start gap-2.5 rounded-lg p-3 active:scale-[0.99]">
      <span data-slot="mobile-case-detail-page-entity-icon" className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <span data-slot="mobile-case-detail-page-entity-text" className="min-w-0 flex-1">
        <span className="block text-2xs font-semibold tracking-wider text-muted-foreground uppercase">{k.label}</span>
        <span className="block font-mono text-sm font-medium text-foreground">{id}</span>
        <span className="block text-xs text-muted-foreground">{subtitle}</span>
      </span>
      {onOpen && <ChevronRight className="mt-2 size-4 shrink-0 text-muted-foreground" />}
    </ItemButton>
  );
}

