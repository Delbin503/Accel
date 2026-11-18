import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Clock, Lock, MapPin, Radar, RotateCcw, SearchX, Trash2 } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { KpiCard, KpiGrid, type KpiTone } from "@accel/ui/components/shared/KpiCard";
import { Banner } from "@accel/ui/components/shared/Banner";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { FilterDropdown } from "@accel/ui/components/shared/FilterDropdown";
import { Toolbar, ToolbarSearch } from "@accel/ui/components/shared/Toolbar";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { cn } from "@accel/ui/lib/utils";
import type { DetectionEvent } from "@/types/detection";
import { EventDrawer } from "@/pages/detection-feed/EventDrawer";
import { EscalateModal } from "@/pages/detection-feed/EscalateModal";
import { LinkCaseModal } from "@/pages/detection-feed/LinkCaseModal";
import { useIncidentCasesStore } from "@/stores/useIncidentCasesStore";
import { SkeletonList, ErrorState } from "../PRD_Detection_Feed/shared";
import {
  ALERT_AT,
  CLEAR_BELOW,
  SITE_OPTIONS,
  SITUATIONS,
  USE_CASE_LABEL,
  USE_CASE_OPTIONS,
  formatMinutes,
  scoreOf,
  type Situation,
} from "./data";
import { FactorChips, RiskBandBadge, RiskScore } from "./parts";
import { asEvent, riskBand } from "./helpers";
import { useDipStore } from "./store";
import { SituationDrawer } from "./SituationDrawer";
import { DismissSituationModal } from "./DismissSituationModal";
import type { DipForcedState } from "./StateTester";

/* ─── Risk bands (KPI cards + filter) ───────────────────────────────────── */

type Band = "all" | "high" | "elevated" | "low";

function bandOf(s: Situation): Exclude<Band, "all"> {
  const score = scoreOf(s);
  return score >= ALERT_AT ? "high" : score >= CLEAR_BELOW ? "elevated" : "low";
}

const BANDS: { key: Band; label: string; sub: string; tone: KpiTone }[] = [
  { key: "all", label: "All situations", sub: "Open, escalated or watching", tone: "primary" },
  { key: "high", label: "High risk", sub: `Score ${ALERT_AT}+ — alerting`, tone: "severity-critical" },
  { key: "elevated", label: "Elevated", sub: `Score ${CLEAR_BELOW}–${ALERT_AT - 1}`, tone: "warning" },
  { key: "low", label: "Low risk", sub: `Below ${CLEAR_BELOW}`, tone: "success" },
];

const EMPTY_COPY: Record<Band, { title: string; description: string }> = {
  all: {
    title: "No developing situations",
    description: `DIP is combining detections across 3 sites. A situation alerts when its risk score reaches ${ALERT_AT}.`,
  },
  high: { title: "No high-risk situations", description: `Situations scoring ${ALERT_AT} or more show here.` },
  elevated: { title: "No elevated situations", description: `Situations scoring ${CLEAR_BELOW}–${ALERT_AT - 1} show here.` },
  low: { title: "No low-risk situations", description: `Situations scoring below ${CLEAR_BELOW} show here.` },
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
  const band = riskBand(scoreOf(s));
  return (
    <div
      data-slot="dip-situation-card"
      onClick={onOpen}
      className={cn(
        "grid cursor-pointer gap-3 rounded-xl border border-l-[3px] border-border bg-card p-3.5 transition-colors hover:bg-muted/30",
        "grid-cols-[56px_1fr] md:grid-cols-[56px_1fr_auto] md:gap-4",
        band.tone === "critical" ? "border-l-severity-critical" : band.tone === "warning" ? "border-l-warning" : "border-l-success"
      )}
    >
      <div data-slot="dip-situation-card-score" className="self-start pt-1">
        <RiskScore situation={s} />
      </div>

      <div data-slot="dip-situation-card-body" className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <RiskBandBadge situation={s} />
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
        {children}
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
      </div>

      <div
        data-slot="dip-situation-card-actions"
        onClick={(e) => e.stopPropagation()}
        className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1 md:flex-col md:items-stretch md:self-start"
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
  const showDismissed = pathname === "/dip/dismissed";

  const createCase = useIncidentCasesStore((s) => s.createCase);
  const storeLinkEvents = useIncidentCasesStore((s) => s.linkEvents);
  const overrides = useDipStore((s) => s.overrides);
  const patch = useDipStore((s) => s.patch);

  const [band, setBand] = React.useState<Band>("all");
  const [sites, setSites] = React.useState<string[]>([]);
  const [useCases, setUseCases] = React.useState<string[]>([]);
  const [search, setSearch] = React.useState("");
  const [showPilot, setShowPilot] = React.useState(true);

  const [drawerId, setDrawerId] = React.useState<string | null>(null);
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
    const c: Record<Band, number> = { all: open.length, high: 0, elevated: 0, low: 0 };
    open.forEach((s) => { c[bandOf(s)] += 1; });
    return c;
  }, [open]);

  const visible = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (showDismissed ? dismissed : open)
      .filter((s) => showDismissed || band === "all" || bandOf(s) === band)
      .filter((s) => sites.length === 0 || sites.includes(s.site))
      .filter((s) => useCases.length === 0 || useCases.includes(s.useCase))
      .filter(
        (s) =>
          !q ||
          [s.id, s.title, s.areaDisplay, s.siteDisplay, s.summary ?? s.ruleSummary].some((v) => v.toLowerCase().includes(q))
      )
      .sort((a, b) => scoreOf(b) - scoreOf(a));
  }, [open, dismissed, showDismissed, band, sites, useCases, search]);

  const filtered = sites.length > 0 || useCases.length > 0 || search.trim().length > 0;
  const clearFilters = () => { setSites([]); setUseCases([]); setSearch(""); };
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
    : band === "all"
      ? "situations"
      : BANDS.find((b) => b.key === band)?.label.toLowerCase();

  return (
    <div data-slot="dip-page" className="space-y-section">
      {showDismissed ? (
        <PageHeader>
          <PageHeader.Content>
            <PageHeader.Title>Dismissed Situations</PageHeader.Title>
          </PageHeader.Content>
          <PageHeader.Actions>
            <Button variant="ghost" size="sm" className="gap-1.5 text-base" onClick={() => navigate("/dip")}>
              <ArrowLeft className="size-3.5" />
              Back to DIP
            </Button>
          </PageHeader.Actions>
        </PageHeader>
      ) : (
        <MainHeader
          dismissedCount={forced === "loading" ? null : dismissed.length}
          onDismissed={() => navigate("/dip/dismissed")}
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
        <KpiGrid cols={4}>
          {BANDS.map((b) => (
            <KpiCard
              key={b.key}
              label={b.label}
              value={forced === "loading" ? "—" : forced === "empty" ? 0 : counts[b.key]}
              sub={b.sub}
              tone={b.tone}
              active={band === b.key && b.key !== "all"}
              onClick={() => setBand(band === b.key ? "all" : b.key)}
            />
          ))}
        </KpiGrid>
      )}

      <Toolbar data-slot="dip-page-toolbar">
        <ToolbarSearch value={search} onChange={setSearch} placeholder="Search situations…" />
        <FilterDropdown label="All sites" options={SITE_OPTIONS} selected={sites} onChange={setSites} className="w-full sm:w-44" />
        <FilterDropdown label="All use cases" options={USE_CASE_OPTIONS} selected={useCases} onChange={setUseCases} className="w-full sm:w-52" />
        {(filtered || band !== "all") && !showDismissed && (
          <Button variant="link" className="h-auto p-0 text-sm text-muted-foreground" onClick={() => { clearFilters(); setBand("all"); }}>
            Clear all
          </Button>
        )}
      </Toolbar>

      {forced === "normal" && visible.length > 0 && (
        <p data-slot="dip-page-list-header" className="px-1 text-base text-muted-foreground">
          <strong className="text-foreground">{visible.length}</strong> {listLabel} · highest risk first
        </p>
      )}

      {forced === "loading" ? (
        <SkeletonList />
      ) : forced === "error" ? (
        <ErrorState onRetry={onResolveForced} />
      ) : (forced === "empty" || visible.length === 0) && !filtered ? (
        <EmptyState
          data-slot="dip-page-empty"
          icon={showDismissed ? Trash2 : Radar}
          title={showDismissed ? "No dismissed situations" : EMPTY_COPY[forced === "empty" ? "all" : band].title}
          description={
            showDismissed
              ? "Situations you dismiss — and why — show here."
              : EMPTY_COPY[forced === "empty" ? "all" : band].description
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
                onOpen={() => setDrawerId(s.id)}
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
                onOpen={() => setDrawerId(s.id)}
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
                <FactorChips situation={s} />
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
          const score = scoreOf(s);
          const caseId = createCase({
            title: data.title,
            severity: data.severity,
            site: s.site,
            siteDisplay: s.siteDisplay,
            assignedTo: data.assignee,
            notes: [`Escalated from DIP situation ${s.id} — risk ${score} (${riskBand(score).label}).`, data.notes.trim()]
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

function MainHeader({ dismissedCount, onDismissed }: { dismissedCount: number | null; onDismissed: () => void }) {
  return (
    <PageHeader>
      <PageHeader.Content>
        <PageHeader.Title>
          <span className="flex items-center gap-2.5">
            DIP
            <StatusBadge tone="success">Live</StatusBadge>
          </span>
        </PageHeader.Title>
      </PageHeader.Content>
      {dismissedCount !== null && (
        <PageHeader.Actions>
          <Button variant="ghost" size="sm" className="gap-1.5 text-base" onClick={onDismissed}>
            <Trash2 className="size-3.5" />
            Dismissed ({dismissedCount})
          </Button>
        </PageHeader.Actions>
      )}
    </PageHeader>
  );
}
