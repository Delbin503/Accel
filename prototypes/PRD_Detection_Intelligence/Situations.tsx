import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Clock, Lock, MapPin, Radar, RotateCcw, SearchX, Trash2, Zap } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { KpiCard, KpiGrid, type KpiTone } from "@accel/ui/components/shared/KpiCard";
import { Banner } from "@accel/ui/components/shared/Banner";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { FilterDropdown } from "@accel/ui/components/shared/FilterDropdown";
import { Toolbar, ToolbarSearch } from "@accel/ui/components/shared/Toolbar";
import { DateRangeBar } from "@accel/ui/components/shared/DateRangeBar";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { cn } from "@accel/ui/lib/utils";
import type { DetectionEvent, Severity } from "@/types/detection";
import { EventDrawer } from "@/pages/detection-feed/EventDrawer";
import { EscalateModal } from "@/pages/detection-feed/EscalateModal";
import { LinkCaseModal } from "@/pages/detection-feed/LinkCaseModal";
import { useIncidentCasesStore } from "@/stores/useIncidentCasesStore";
import { SkeletonList, ErrorState } from "../PRD_Detection_Feed/shared";
import {
  SITE_OPTIONS,
  SITUATIONS,
  USE_CASE_LABEL,
  USE_CASE_OPTIONS,
  formatMinutes,
  scoreOf,
  type Situation,
} from "./data";
import { SituationSeverityBadge } from "./parts";
import { SEVERITY_LABEL, asEvent, severityOf } from "./helpers";
import { RecommendationStrip } from "./Recommendation";
import { ViewTabs } from "./ViewTabs";
import { useDipStore } from "./store";
import { SituationDrawer } from "./SituationDrawer";
import { DismissSituationModal } from "./DismissSituationModal";
import type { DipForcedState } from "./StateTester";

/* ── Dismissed date filter ───────────────────────────────────────────── */

/* DIP's "today": the newest situations are from 19 May 2026, so the presets count back from here. */
const DIP_TODAY = "2026-05-19";
type DatePreset = "all" | "today" | "week" | "month" | "custom";
const DATE_PRESETS: { key: DatePreset; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
];
function daysBefore(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}
function inDateRange(iso: string, preset: DatePreset, from: string, to: string): boolean {
  if (preset === "all") return true;
  if (preset === "today") return iso === DIP_TODAY;
  if (preset === "week") return iso >= daysBefore(DIP_TODAY, 6) && iso <= DIP_TODAY;
  if (preset === "month") return iso >= daysBefore(DIP_TODAY, 29) && iso <= DIP_TODAY;
  return (!from || iso >= from) && (!to || iso <= to);
}

/* ─── KPI cards + filter — the Detection Feed's own scale ───────────────── */

type Filter = "all" | Severity | "escalated";

const KPIS: { key: Filter; label: string; sub: string; tone: KpiTone }[] = [
  { key: "all", label: "Total", sub: "Across 3 sites", tone: "primary" },
  { key: "critical", label: "Critical", sub: "Immediate threat", tone: "severity-critical" },
  { key: "medium", label: "Medium", sub: "Needs review", tone: "severity-medium" },
  { key: "low", label: "Low", sub: "Informational", tone: "severity-low" },
  { key: "escalated", label: "Escalated", sub: "In incident case", tone: "success" },
];

function matches(s: Situation, f: Filter) {
  if (f === "all") return true;
  if (f === "escalated") return s.status === "escalated";
  return severityOf(s) === f;
}

const EMPTY_COPY: Record<Filter, { title: string; description: string }> = {
  all: {
    title: "No developing situations",
    description: "DIP is combining detections across 3 sites. A situation shows here when it needs attention.",
  },
  critical: { title: "No critical situations", description: "Immediate threats show here." },
  medium: { title: "No medium situations", description: "Situations that need review show here." },
  low: { title: "No low situations", description: "Informational situations show here." },
  escalated: { title: "Nothing escalated yet", description: "Situations you escalate or link to a case show here." },
};

const SEVERITY_EDGE: Record<Severity, string> = {
  critical: "border-l-severity-critical",
  medium: "border-l-severity-medium",
  low: "border-l-severity-low",
};

/** The situation id first (so the case points back to DIP), then the real detections it combined. */
function caseIncidentIds(s: Situation) {
  return [s.id, ...s.signals.flatMap((sig) => (sig.eventId ? [sig.eventId] : []))];
}

/* ─── Cards ─────────────────────────────────────────────────────────────── */

function CardShell({
  situation: s,
  onOpen,
  children,
  actions,
}: {
  situation: Situation;
  onOpen: () => void;
  children?: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <div
      data-slot="dip-situation-card"
      onClick={onOpen}
      className={cn(
        "grid cursor-pointer grid-cols-1 gap-3 rounded-xl border border-l-[3px] border-border bg-card p-3.5 transition-colors hover:bg-muted/30",
        "md:grid-cols-[1fr_auto] md:gap-4",
        SEVERITY_EDGE[severityOf(s)]
      )}
    >
      <div data-slot="dip-situation-card-body" className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <SituationSeverityBadge situation={s} />
          <StatusBadge tone="neutral" dot={false}>{USE_CASE_LABEL[s.useCase]}</StatusBadge>
          {s.status === "escalated" && <StatusBadge tone="success">Escalated · {s.caseId}</StatusBadge>}
          {!s.summary && <StatusBadge tone="violet" dot={false}>AI summary pending</StatusBadge>}
        </div>
        <Button
          variant="link"
          onClick={(e) => { e.stopPropagation(); onOpen(); }}
          className="h-auto whitespace-normal p-0 text-left text-md font-semibold text-foreground hover:text-primary-ink"
        >
          {s.title}
        </Button>
        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{s.summary ?? s.ruleSummary}</p>
        <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" />
            {s.siteDisplay} · {s.areaDisplay}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" />
            {s.dateDisplay}, from {s.startedAt} · developing {formatMinutes(s.minutes)}
          </span>
          <span>{s.signals.length} detections combined</span>
        </p>
        {children}
      </div>

      <div
        data-slot="dip-situation-card-actions"
        onClick={(e) => e.stopPropagation()}
        className="flex flex-wrap gap-1.5 md:flex-col md:items-stretch md:self-start"
      >
        {actions}
      </div>
    </div>
  );
}

/* ─── Page ──────────────────────────────────────────────────────────────── */

export default function SituationsPage({
  forced,
  onResolveForced,
}: {
  forced: DipForcedState;
  onResolveForced: () => void;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const showDismissed = pathname === "/detection-feed/dip/dismissed";

  const createCase = useIncidentCasesStore((s) => s.createCase);
  const storeLinkEvents = useIncidentCasesStore((s) => s.linkEvents);
  const overrides = useDipStore((s) => s.overrides);
  const patch = useDipStore((s) => s.patch);

  const [filter, setFilter] = React.useState<Filter>("all");
  const [sites, setSites] = React.useState<string[]>([]);
  const [useCases, setUseCases] = React.useState<string[]>([]);
  const [search, setSearch] = React.useState("");
  const [showPilot, setShowPilot] = React.useState(true);
  /* Dismissed situations only: when the situation happened. */
  const [datePreset, setDatePreset] = React.useState<DatePreset>("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");

  const [drawerId, setDrawerId] = React.useState<string | null>(null);
  /** Set when the card's recommendation strip opened the drawer — scrolls to that section. */
  const [drawerFocus, setDrawerFocus] = React.useState<"recommendation" | undefined>(undefined);
  const openDrawer = (id: string, focus?: "recommendation") => { setDrawerFocus(focus); setDrawerId(id); };
  /* PROTOTYPE-ONLY: simulated live situations, as on the Detection Feed tab — the operator pulls them in. */
  const [liveCount, setLiveCount] = React.useState(0);
  /** A detection opened from the situation drawer — stacks on top of it. */
  const [drawerEvent, setDrawerEvent] = React.useState<DetectionEvent | null>(null);
  const [escalateId, setEscalateId] = React.useState<string | null>(null);
  const [linkId, setLinkId] = React.useState<string | null>(null);
  const [dismissId, setDismissId] = React.useState<string | null>(null);

  const all = React.useMemo(() => SITUATIONS.map((s) => ({ ...s, ...overrides[s.id] })), [overrides]);
  const find = (id: string | null) => (id ? all.find((s) => s.id === id) ?? null : null);

  const open = React.useMemo(() => all.filter((s) => s.status !== "dismissed"), [all]);
  const dismissed = React.useMemo(() => all.filter((s) => s.status === "dismissed"), [all]);

  const counts = React.useMemo(() => {
    const c = {} as Record<Filter, number>;
    KPIS.forEach((k) => { c[k.key] = open.filter((s) => matches(s, k.key)).length; });
    return c;
  }, [open]);

  React.useEffect(() => {
    if (forced !== "normal" || showDismissed) return;
    const id = window.setInterval(() => setLiveCount((c) => c + 1), 8000);
    return () => window.clearInterval(id);
  }, [forced, showDismissed]);

  const visible = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (showDismissed ? dismissed : open)
      .filter((s) => showDismissed || matches(s, filter))
      .filter((s) => sites.length === 0 || sites.includes(s.site))
      .filter((s) => useCases.length === 0 || useCases.includes(s.useCase))
      .filter((s) => !showDismissed || inDateRange(s.date, datePreset, dateFrom, dateTo))
      .filter(
        (s) =>
          !q ||
          [s.id, s.title, s.areaDisplay, s.siteDisplay, s.summary ?? s.ruleSummary].some((v) => v.toLowerCase().includes(q))
      )
      .sort((a, b) => scoreOf(b) - scoreOf(a));
  }, [open, dismissed, showDismissed, filter, sites, useCases, search, datePreset, dateFrom, dateTo]);

  const dated = showDismissed && datePreset !== "all";
  const filtered = sites.length > 0 || useCases.length > 0 || search.trim().length > 0 || dated;
  const clearDate = () => { setDatePreset("all"); setDateFrom(""); setDateTo(""); };
  const clearFilters = () => { setSites([]); setUseCases([]); setSearch(""); clearDate(); };
  const viewCase = (s: Situation) => navigate(s.caseId ? `/incidents/${s.caseId}` : "/incidents");
  const restore = (s: Situation) => {
    patch(s.id, { status: "open", caseId: undefined, dismissal: undefined });
    toast.success("Situation restored", { description: `${s.id} is back in DIP.` });
  };

  const drawerSituation = find(drawerId);
  const escalateSituation = find(escalateId);
  const linkSituation = find(linkId);
  const dismissSituation = find(dismissId);

  /* ── Locked (plan below Professional) ───────────────────────────── */
  if (forced === "locked") {
    return (
      <div data-slot="dip-page" className="space-y-section">
        <MainHeader dismissedCount={null} onDismissed={() => {}} />
        <EmptyState
          data-slot="dip-page-locked"
          icon={Lock}
          title="DIP is on Professional and above"
          description="DIP combines your detections with where and when they happen, and ranks what to act on first — one scored situation instead of 100 alerts."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => navigate("/billing")}>Compare plans</Button>
              <Button size="sm" variant="outline" onClick={onResolveForced}>Join the free pilot</Button>
            </div>
          }
        />
      </div>
    );
  }

  const listLabel = showDismissed
    ? "dismissed"
    : filter === "all"
      ? "situations"
      : `${KPIS.find((k) => k.key === filter)?.label.toLowerCase()}`;

  return (
    <div data-slot="dip-page" className="space-y-section">
      {showDismissed ? (
        <PageHeader>
          <PageHeader.Content>
            <PageHeader.Title>Dismissed Situations</PageHeader.Title>
          </PageHeader.Content>
          <PageHeader.Actions>
            <Button variant="ghost" size="sm" className="gap-1.5 text-base" onClick={() => navigate("/detection-feed/dip")}>
              <ArrowLeft className="size-3.5" />
              Back to DIP
            </Button>
          </PageHeader.Actions>
        </PageHeader>
      ) : (
        <MainHeader
          dismissedCount={forced === "loading" ? null : dismissed.length}
          onDismissed={() => navigate("/detection-feed/dip/dismissed")}
        />
      )}

      {!showDismissed && showPilot && forced !== "loading" && (
        <Banner tone="info" title="DIP pilot." onDismiss={() => setShowPilot(false)} dismissLabel="Hide pilot notice">
          Free during the pilot. Every dismissal tells DIP what's normal for your sites, so scores get more accurate.
        </Banner>
      )}

      {showDismissed ? (
        <Banner tone="info" title="Dismissals train DIP.">
          Each reason below tunes how DIP scores that area. Restore a situation if it was dismissed by mistake.
        </Banner>
      ) : (
        <KpiGrid cols={5}>
          {KPIS.map((k) => (
            <KpiCard
              key={k.key}
              label={k.label}
              value={forced === "loading" ? "—" : forced === "empty" ? 0 : counts[k.key]}
              sub={k.sub}
              tone={k.tone}
              active={filter === k.key && k.key !== "all"}
              onClick={() => setFilter(filter === k.key ? "all" : k.key)}
            />
          ))}
        </KpiGrid>
      )}

      {showDismissed && (
        <DateRangeBar
          presets={DATE_PRESETS}
          active={datePreset}
          onSelect={(k) => { setDatePreset(k as DatePreset); if (k !== "custom") { setDateFrom(""); setDateTo(""); } }}
          customFrom={dateFrom}
          customTo={dateTo}
          onCustomApply={(f, t) => { setDateFrom(f); setDateTo(t || DIP_TODAY); }}
          onCustomReset={clearDate}
          maxDate={DIP_TODAY}
          showingLabel={<>Showing <strong className="text-foreground">{datePreset === "custom" ? "Custom range" : DATE_PRESETS.find((p) => p.key === datePreset)?.label}</strong></>}
        />
      )}

      <Toolbar data-slot="dip-page-toolbar">
        <ToolbarSearch value={search} onChange={setSearch} placeholder="Search situations…" />
        <FilterDropdown label="All sites" options={SITE_OPTIONS} selected={sites} onChange={setSites} className="w-full sm:w-44" />
        <FilterDropdown label="All use cases" options={USE_CASE_OPTIONS} selected={useCases} onChange={setUseCases} className="w-full sm:w-52" />
        {(filtered || filter !== "all") && (
          <Button variant="link" className="h-auto p-0 text-sm text-muted-foreground" onClick={() => { clearFilters(); setFilter("all"); }}>
            Clear all
          </Button>
        )}
      </Toolbar>

      {forced === "normal" && visible.length > 0 && (
        <p data-slot="dip-page-list-header" className="px-1 text-base text-muted-foreground">
          <strong className="text-foreground">{visible.length}</strong> {listLabel} · most severe first
        </p>
      )}

      {/* ── Live "N new situations" pill — same as the Detection Feed tab ─── */}
      {forced === "normal" && !showDismissed && liveCount > 0 && (
        <Button variant="outline" size="sm" data-slot="dip-page-live-pill"
          onClick={() => {
            toast.message(`Loaded ${liveCount} new situation${liveCount === 1 ? "" : "s"}`);
            setLiveCount(0);
          }}
          className="mx-auto flex h-auto gap-2 rounded-full border border-info/40 bg-info/15 px-4 py-1.5 text-sm font-semibold text-info shadow-raised transition-colors hover:bg-info/25 hover:text-info dark:border-info/40 dark:bg-info/15 dark:hover:bg-info/25"
        >
          <Zap className="size-3.5" />
          {liveCount} new situation{liveCount === 1 ? "" : "s"} — click to show
        </Button>
      )}

      {forced === "loading" ? (
        <SkeletonList />
      ) : forced === "error" ? (
        <ErrorState onRetry={onResolveForced} />
      ) : (forced === "empty" || visible.length === 0) && !filtered ? (
        <EmptyState
          data-slot="dip-page-empty"
          icon={showDismissed ? Trash2 : Radar}
          title={showDismissed ? "No dismissed situations" : EMPTY_COPY[forced === "empty" ? "all" : filter].title}
          description={
            showDismissed
              ? "Situations you dismiss — and why — show here."
              : EMPTY_COPY[forced === "empty" ? "all" : filter].description
          }
          action={forced === "empty" ? <Button size="sm" variant="outline" onClick={onResolveForced}>Show sample data</Button> : undefined}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          data-slot="dip-page-no-match"
          icon={SearchX}
          title="No situations match these filters"
          action={<Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button>}
        />
      ) : (
        <div data-slot="dip-page-list" className="space-y-2.5">
          {visible.map((s) =>
            showDismissed ? (
              <CardShell
                key={s.id}
                situation={s}
                onOpen={() => openDrawer(s.id)}
                actions={
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => restore(s)}
                  >
                    <RotateCcw className="size-3.5" />
                    Restore
                  </Button>
                }
              >
                {s.dismissal && (
                  <p data-slot="dip-dismissal" className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                    <strong className="text-foreground">{s.dismissal.reason}</strong> · dismissed by {s.dismissal.by}, {s.dismissal.at}
                    {s.dismissal.notes && <span className="mt-0.5 block">“{s.dismissal.notes}”</span>}
                  </p>
                )}
              </CardShell>
            ) : (
              <CardShell
                key={s.id}
                situation={s}
                onOpen={() => openDrawer(s.id)}
                actions={
                  s.status === "escalated" ? (
                    <Button variant="outline" size="sm" className="text-xs" onClick={() => viewCase(s)}>
                      View case →
                    </Button>
                  ) : (
                    <>
                      <Button size="sm" className="text-xs" onClick={() => setEscalateId(s.id)}>
                        Escalate new case
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => setLinkId(s.id)}>
                        Link existing case
                      </Button>
                      <Button variant="ghost" size="sm" className="text-xs" onClick={() => setDismissId(s.id)}>
                        Dismiss
                      </Button>
                    </>
                  )
                }
              >
                <RecommendationStrip situation={s} onOpen={() => openDrawer(s.id, "recommendation")} />
              </CardShell>
            )
          )}
        </div>
      )}

      {/* ── Overlays ─────────────────────────────────────────────────── */}
      <SituationDrawer
        situation={drawerSituation}
        open={!!drawerSituation}
        onClose={() => setDrawerId(null)}
        onEscalate={() => setEscalateId(drawerId)}
        onLink={() => setLinkId(drawerId)}
        onDismiss={() => setDismissId(drawerId)}
        onViewCase={() => drawerSituation && viewCase(drawerSituation)}
        onRestore={() => {
          if (!drawerSituation) return;
          restore(drawerSituation);
          setDrawerId(null);
        }}
        onOpenEvent={setDrawerEvent}
        focus={drawerFocus}
      />

      <EventDrawer
        event={drawerEvent}
        open={!!drawerEvent}
        onClose={() => setDrawerEvent(null)}
        onEscalate={() => toast.message("Escalate from the situation — it carries the full context.")}
        onDismiss={() => toast.message("Dismiss from the situation so DIP learns from it.")}
      />

      <EscalateModal
        event={escalateSituation ? asEvent(escalateSituation) : null}
        open={!!escalateSituation}
        onClose={() => setEscalateId(null)}
        onConfirm={(data) => {
          if (!escalateSituation) return;
          const s = escalateSituation;
          const caseId = createCase({
            title: data.title,
            severity: data.severity,
            site: s.site,
            siteDisplay: s.siteDisplay,
            assignedTo: data.assignee,
            notes: [`Escalated from DIP situation ${s.id} — ${SEVERITY_LABEL[severityOf(s)]}.`, data.notes.trim()]
              .filter(Boolean)
              .join("\n\n"),
            incidentIds: caseIncidentIds(s),
          });
          patch(s.id, { status: "escalated", caseId });
          toast.success("Case created", {
            description: `${s.id} escalated to ${caseId}. It's in Incident Cases.`,
            action: { label: "View case", onClick: () => navigate(`/incidents/${caseId}`) },
          });
          setEscalateId(null);
        }}
      />

      <LinkCaseModal
        eventIds={linkSituation ? [linkSituation.id] : []}
        eventSite={linkSituation?.site ?? ""}
        eventSiteDisplay={linkSituation?.siteDisplay ?? ""}
        open={!!linkSituation}
        onClose={() => setLinkId(null)}
        onConfirm={(caseId) => {
          if (!linkSituation) return;
          storeLinkEvents(caseId, caseIncidentIds(linkSituation));
          patch(linkSituation.id, { status: "escalated", caseId });
          toast.success("Situation linked", {
            description: `${linkSituation.id} added to ${caseId}.`,
            action: { label: "View case", onClick: () => navigate(`/incidents/${caseId}`) },
          });
          setLinkId(null);
        }}
      />

      <DismissSituationModal
        situation={dismissSituation}
        open={!!dismissSituation}
        onClose={() => setDismissId(null)}
        onConfirm={({ reason, notes }) => {
          if (!dismissSituation) return;
          const now = new Date();
          patch(dismissSituation.id, {
            status: "dismissed",
            dismissal: {
              reason,
              by: "You",
              at: now.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }),
              notes: notes || undefined,
            },
          });
          if (drawerId === dismissSituation.id) setDrawerId(null);
          toast.success("Situation dismissed", {
            description: `Thanks — DIP will weigh this when scoring ${dismissSituation.areaDisplay}.`,
          });
          setDismissId(null);
        }}
      />
    </div>
  );
}

/** Same header as the Detection Feed tab — title, Live, Dismissed, then the DIP / Detection Feed tabs — so switching tabs doesn't jump. */
function MainHeader({ dismissedCount, onDismissed }: { dismissedCount: number | null; onDismissed: () => void }) {
  return (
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
      <PageHeader.Actions>
        {dismissedCount !== null && (
          <Button variant="ghost" size="sm" className="gap-1.5 text-base" onClick={onDismissed}>
            <Trash2 className="size-3.5" />
            Dismissed ({dismissedCount})
          </Button>
        )}
        <ViewTabs />
      </PageHeader.Actions>
    </PageHeader>
  );
}
