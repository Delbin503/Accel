import * as React from "react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { LineChart } from "@accel/ui/components/charts";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  EyeOff,
  Filter,
  FolderOpen,
  GripVertical,
  LayoutDashboard,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  ScrollText,
  TriangleAlert,
  Video,
  X,
  Building2,
} from "lucide-react";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { Button } from "@accel/ui/components/ui/button";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { Label } from "@accel/ui/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { KpiCard } from "@accel/ui/components/shared/KpiCard";
import { DateRangeBar } from "@accel/ui/components/shared/DateRangeBar";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import { cn } from "@accel/ui/lib/utils";
import { useCamerasStore } from "@/stores/useCamerasStore";
import { useModelStatusStore } from "@/stores/useModelStatusStore";
import type { CameraData } from "@/types/cameras";
import { useSitesStore } from "@/stores/useSitesStore";
import { MOCK_EVENTS } from "@/mocks/detectionFeed";
import { MOCK_CASES } from "@/mocks/incidentCases";
import { MOCK_ACTIVITY_LOGS, ACTIVITY_KIND_LABELS, ACTIVITY_KIND_STYLES } from "@/mocks/activityLogs";
import { MOCK_NVRS } from "@/mocks/nvr";
import { SYSTEM_HEALTH_PRESENTATION, useSystemStatus } from "@/hooks/useSystemStatus";
import { VisitorKpis } from "./VisitorKpis";
import { visitorStats } from "./visitorStats";
import { ReidMapPanel } from "./reid/ReidMapPanel";
import { DashboardSkeleton, ErrorState, type ForcedState, type HealthMode, type ScaleMode } from "../PRD_Dashboard/states";
import {
  DEFAULT_LAYOUT,
  hiddenPanels,
  loadLayout,
  panelDef,
  placePanel,
  saveLayout,
  shiftPanel,
  type PanelId,
} from "./dashboardLayout";

/** Stable empty list for the forced empty state (keeps memo deps stable). */
const NO_CAMERAS: CameraData[] = [];

/* Dashboard, made customizable for Phase 1.3.

   The panels are the current dashboard's sections, unchanged, plus the visitor
   counts from Live Monitoring as a panel of their own. "Customize" puts the
   page into edit mode: drag a panel to move it, click it for Move and Remove,
   and anything removed waits in a drawer on the right to be dragged back in.
   Nothing is lost by removing a panel — it is only parked. */

/* Reference "today" for date-range filtering — matches newest event in mocks. */
const REFERENCE_TODAY = "2026-05-19";

/* ── Section Card ────────────────────────────────────────────────────── */

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    /* h-full: two half-width panels in a row (Recent Detections, Incident Cases) end level. */
    <div data-slot="dashboard-section" className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div data-slot="dashboard-section-header" className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <TruncatedText text={title} className="min-w-0 flex-1 text-base font-bold text-foreground" />
        {action}
      </div>
      <div data-slot="dashboard-section-body" className="flex-1 p-4">{children}</div>
    </div>
  );
}

/* ── Severity styles ─────────────────────────────────────────────────── */

const SEV_STYLES = {
  critical: { bg: "bg-severity-critical/15", text: "text-severity-critical", label: "Critical", dot: "bg-severity-critical" },
  medium:   { bg: "bg-warning/15",      text: "text-warning",      label: "Medium",   dot: "bg-warning" },
  low:      { bg: "bg-info/15",         text: "text-info",         label: "Low",      dot: "bg-info" },
};


/* ── Detections by Site: chart colours + ranked site list ─────────────── */

type SiteDetections = { site: string; critical: number; medium: number; low: number; total: number };

/* Up to five picked sites share the trend chart ("Show all" plots every site),
   each with its own colour for as long as it stays on. A site keeps its
   preferred colour (Sembawang yellow, Astra green, FedEx blue) when that colour
   is free. Ten colours, so ten sites never share one. */
const MAX_CHART_SITES = 5;
/* A workspace has at most five sites, so the per-site panels never list more. */
const MAX_SITES = 5;
const CHART_SITE_COLORS = [
  "var(--info)", "var(--warning)", "var(--success)", "var(--violet)", "var(--primary)",
  "var(--chart-4)", "var(--severity-critical)", "var(--chart-2)", "var(--chart-3)", "var(--muted-foreground)",
];
const SITE_COLOR_MAP: Record<string, string> = {
  "Sembawang Naval": "var(--warning)",
  "Astra HQ":        "var(--success)",
  "FedEx Changi":    "var(--info)",
};

/** Colours for the charted sites: kept ones keep theirs, new ones take a free colour. */
function chartColors(sites: string[], prev: Record<string, string> = {}) {
  const out: Record<string, string> = {};
  for (const site of sites) if (prev[site]) out[site] = prev[site];
  for (const site of sites) {
    if (out[site]) continue;
    const taken = Object.values(out);
    const pref = SITE_COLOR_MAP[site];
    out[site] = pref && !taken.includes(pref)
      ? pref
      : CHART_SITE_COLORS.find((c) => !taken.includes(c)) ?? CHART_SITE_COLORS[taken.length % CHART_SITE_COLORS.length];
  }
  return out;
}

const SEV_ORDER = ["critical", "medium", "low"] as const;

/* PROTOTYPE-ONLY: two extra sites for the Detections by Site panel — [site, critical, medium, low] —
   so the three real sites make five, the most a workspace has. One detection each, so they
   rank below the real sites (the sort keeps ties in order). */
const DEMO_EXTRA_SITES: [string, number, number, number][] = [
  ["Tuas Depot",  1, 0, 0],
  ["Jurong Port", 0, 1, 0],
];

/** Hover card for a site row: its alert count and the count at each severity. */
function SiteAlertsSummary({ site }: { site: SiteDetections }) {
  return (
    <div data-slot="site-alerts-summary" className="text-left">
      <div data-slot="site-alerts-summary-header" className="border-b border-border px-3 py-2">
        <p className="truncate text-xs font-bold">{site.site}</p>
        <p className="text-2xs opacity-80">
          <strong className="font-mono">{site.total}</strong> alert{site.total === 1 ? "" : "s"} in this range
        </p>
      </div>
      <ul data-slot="site-alerts-summary-rows" className="space-y-1 px-3 py-2">
        {SEV_ORDER.map((k) => (
          <li key={k} className="flex items-center gap-2 text-xs">
            <span className={cn("size-1.5 rounded-full", SEV_STYLES[k].dot)} />
            <span className="flex-1">{SEV_STYLES[k].label}</span>
            <span className="font-mono font-bold">{site[k]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Every site, ranked by detections, with its severity split. A row toggles the
    site on the trend chart; at most five sites (MAX_SITES). */
function SiteRankList({
  sites,
  colors,
  onToggle,
  showAll,
  onShowAllChange,
}: {
  sites: SiteDetections[];
  colors: Record<string, string>;
  onToggle: (site: string) => void;
  showAll: boolean;
  onShowAllChange: (next: boolean) => void;
}) {
  const max = Math.max(1, ...sites.map((s) => s.total));
  const charted = Object.keys(colors).length;
  return (
    <div data-slot="site-rank-list" className="flex min-w-0 flex-col">
      <div data-slot="site-rank-list-header" className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
        <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
          Sites · {sites.length}
          <span className="font-normal normal-case tracking-normal"> · {charted} on chart</span>
        </span>
        <span data-slot="site-rank-list-show-all" className="inline-flex items-center gap-1.5">
          <Checkbox id="site-rank-show-all" checked={showAll} onCheckedChange={(c) => onShowAllChange(c === true)} />
          <Label htmlFor="site-rank-show-all" className="cursor-pointer text-2xs font-semibold text-muted-foreground">
            Show all
          </Label>
        </span>
      </div>
      {/* At most five sites: beside the chart the rows share its height, so the
          list fills the column instead of leaving space under it. */}
      <ul data-slot="site-rank-list-rows" className="flex flex-1 flex-col gap-1">
        {sites.map((s) => {
          const color = colors[s.site];
          const on = !!color;
          return (
            <li key={s.site} className="flex min-h-0 flex-1">
              <Tooltip>
              <TooltipTrigger asChild>
              <ItemButton
                variant="plain"
                aria-pressed={on}
                onClick={() => onToggle(s.site)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors hover:bg-muted/60",
                  on && "bg-muted/40",
                )}
              >
                <span
                  aria-hidden
                  className={cn("size-3 flex-shrink-0 rounded-full", !on && "border-[1.5px] border-muted-foreground/50")}
                  style={on ? { background: color } : undefined}
                />
                <TruncatedText
                  text={s.site}
                  className={cn("min-w-0 flex-1 text-base", on ? "font-semibold text-foreground" : "text-muted-foreground")}
                />
                <span className="flex w-16 flex-shrink-0 justify-end" aria-hidden>
                  <span
                    className="flex h-1.5 overflow-hidden rounded-full bg-muted"
                    style={{ width: `${Math.max(12, (s.total / max) * 100)}%` }}
                  >
                    {SEV_ORDER.map((k) =>
                      s[k] > 0 ? (
                        <span key={k} className={SEV_STYLES[k].dot} style={{ width: `${(s[k] / s.total) * 100}%` }} />
                      ) : null,
                    )}
                  </span>
                </span>
                <span className="w-7 flex-shrink-0 text-right font-mono text-sm font-bold text-foreground">{s.total}</span>
              </ItemButton>
              </TooltipTrigger>
              <TooltipContent side="left" align="center" className="w-48 p-0">
                <SiteAlertsSummary site={s} />
              </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ul>
      <div data-slot="site-rank-list-legend" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-2xs text-muted-foreground">
        {SEV_ORDER.map((k) => (
          <span key={k} className="inline-flex items-center gap-1">
            <span className={cn("size-1.5 rounded-full", SEV_STYLES[k].dot)} />
            {SEV_STYLES[k].label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Cameras by Site: ranked list ────────────────────────────────────── */

type SiteCameras = { name: string; online: number; offline: number };

/* PROTOTYPE-ONLY: cameras for the two demo sites (see DEMO_EXTRA_SITES) — [site, online, offline]. */
const DEMO_EXTRA_SITE_CAMERAS: [string, number, number][] = [
  ["Tuas Depot", 3, 1],
  ["Jurong Port", 4, 0],
];

/** Every site's cameras as an online/offline bar, sites with offline cameras
    first. At most five sites (MAX_SITES); hover a row for the counts. */
function SiteCameraList({ sites }: { sites: SiteCameras[] }) {
  const ranked = [...sites].sort((a, b) => b.offline - a.offline || b.online + b.offline - (a.online + a.offline));
  const max = Math.max(1, ...ranked.map((s) => s.online + s.offline));
  const total = ranked.reduce((n, s) => n + s.online + s.offline, 0);
  const offline = ranked.reduce((n, s) => n + s.offline, 0);
  return (
    <div data-slot="site-camera-list" className="flex h-full min-w-0 flex-col">
      <div data-slot="site-camera-list-header" className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
        <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
          Sites · {ranked.length}
          <span className="font-normal normal-case tracking-normal"> · {total} cameras</span>
        </span>
        <span className={cn("text-2xs font-semibold", offline > 0 ? "text-severity-critical" : "text-muted-foreground")}>
          {offline} offline
        </span>
      </div>
      {/* At most five sites — the rows share the card's height, so it has no empty space below. */}
      <ul data-slot="site-camera-list-rows" className="flex flex-1 flex-col gap-1">
        {ranked.map((s) => {
          const count = s.online + s.offline;
          return (
            <li key={s.name} className="flex min-h-0 flex-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div
                    tabIndex={0}
                    className="flex flex-1 items-center gap-3 rounded-md px-3 py-2 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <TruncatedText text={s.name} className="w-36 flex-shrink-0 text-base text-foreground" />
                    <span className="flex min-w-0 flex-1" aria-hidden>
                      <span
                        className="flex h-2.5 overflow-hidden rounded-full bg-muted"
                        style={{ width: `${Math.max(6, (count / max) * 100)}%` }}
                      >
                        <span className="bg-success" style={{ width: `${(s.online / Math.max(1, count)) * 100}%` }} />
                        <span className="bg-severity-critical" style={{ width: `${(s.offline / Math.max(1, count)) * 100}%` }} />
                      </span>
                    </span>
                    <span className="w-12 flex-shrink-0 text-right font-mono text-sm">
                      <strong className="text-foreground">{s.online}</strong>
                      <span className="text-muted-foreground">/{count}</span>
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="w-44 p-0">
                  <div data-slot="site-camera-summary" className="text-left">
                    <div className="border-b border-border px-3 py-2">
                      <p className="truncate text-xs font-bold">{s.name}</p>
                      <p className="text-2xs opacity-80">
                        <strong className="font-mono">{count}</strong> camera{count === 1 ? "" : "s"}
                      </p>
                    </div>
                    <ul className="space-y-1 px-3 py-2">
                      <li className="flex items-center gap-2 text-xs">
                        <span className="size-1.5 rounded-full bg-success" />
                        <span className="flex-1">Online</span>
                        <span className="font-mono font-bold">{s.online}</span>
                      </li>
                      <li className="flex items-center gap-2 text-xs">
                        <span className="size-1.5 rounded-full bg-severity-critical" />
                        <span className="flex-1">Offline</span>
                        <span className="font-mono font-bold">{s.offline}</span>
                      </li>
                    </ul>
                  </div>
                </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ul>
      <div data-slot="site-camera-list-legend" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-2xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-success" />
          Online
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-severity-critical" />
          Offline
        </span>
        <span className="ml-auto">online / total</span>
      </div>
    </div>
  );
}

/* ── Site multi-select dropdown ──────────────────────────────────────── */

function SiteMultiSelect({
  options, selected, onChange,
}: {
  options: { id: string; name: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const allSelected = selected.length === 0 || selected.length === options.length;
  const label =
    selected.length === 0 || selected.length === options.length
      ? "All sites"
      : selected.length === 1
        ? options.find((o) => o.id === selected[0])?.name ?? "1 site"
        : `${selected.length} sites`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "inline-flex h-auto items-center gap-1.5 rounded-full border bg-transparent px-3 py-1 text-sm font-semibold transition-colors",
            allSelected
              ? "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
              : "border-primary bg-primary/10 text-primary-ink"
          )}
        >
          <Filter className="size-3" />
          {label}
          <ChevronDown className="size-3 opacity-70" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-2">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Filter by site</p>
          <Button
            variant="link"
            onClick={() => onChange([])}
            className="h-auto p-0 text-2xs font-semibold uppercase tracking-wider text-primary-ink hover:underline"
          >
            All
          </Button>
        </div>
        <div className="max-h-64 space-y-0.5 overflow-y-auto">
          {options.map((o) => {
            const checked = selected.includes(o.id);
            return (
              <ItemButton
                variant="plain"
                key={o.id}
                onClick={() => onChange(checked ? selected.filter((s) => s !== o.id) : [...selected, o.id])}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60"
              >
                <span
                  className={cn(
                    "flex size-3.5 flex-shrink-0 items-center justify-center rounded-sm border",
                    checked ? "border-primary bg-primary-fill text-primary-foreground" : "border-input"
                  )}
                >
                  {checked && <Check className="size-2.5" strokeWidth={3} />}
                </span>
                <TruncatedText text={o.name} className="min-w-0 flex-1 text-foreground" />
              </ItemButton>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}


/* ── Layout spans ─────────────────────────────────────────────────────── */

/**
 * Which column span each panel gets. Half-width panels pair up; one left
 * without a partner (next to a full-width panel, or last) takes the whole row
 * instead of leaving a hole — so removing a panel never leaves a gap.
 */
function spansFor(layout: PanelId[]): Record<string, "full" | "half"> {
  const spans: Record<string, "full" | "half"> = {};
  let openHalf = false;
  layout.forEach((id, i) => {
    if (panelDef(id).width === "full") {
      spans[id] = "full";
      openHalf = false;
      return;
    }
    if (openHalf) {
      spans[id] = "half";
      openHalf = false;
      return;
    }
    const next = layout[i + 1];
    const pairs = next !== undefined && panelDef(next).width === "half";
    spans[id] = pairs ? "half" : "full";
    openHalf = pairs;
  });
  return spans;
}

/* ── Edit-mode chrome ─────────────────────────────────────────────────── */

type DragSource = "board" | "drawer";
type Drop = { target: PanelId | null; side: "before" | "after" };

function PanelFrame({
  id, span, editing, selected, dragging, drop, onSelect, onDragStart, onDragEnd, onDragOver, onDrop,
  onMove, onRemove, canMoveUp, canMoveDown, children,
}: {
  id: PanelId;
  span: "full" | "half";
  editing: boolean;
  selected: boolean;
  dragging: boolean;
  drop: "before" | "after" | null;
  onSelect: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent, side: "before" | "after") => void;
  onDrop: (e: React.DragEvent) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  children: React.ReactNode;
}) {
  const def = panelDef(id);
  const Icon = def.icon;

  if (!editing) {
    return <div className={cn("@container min-w-0", span === "full" && "@2xl/canvas:col-span-2")}>{children}</div>;
  }

  /* Paired panels sit side by side, so a drop lands left or right of them;
     full-width panels stack, so it lands above or below. */
  function sideFor(e: React.DragEvent): "before" | "after" {
    const r = e.currentTarget.getBoundingClientRect();
    return span === "half"
      ? e.clientX < r.left + r.width / 2 ? "before" : "after"
      : e.clientY < r.top + r.height / 2 ? "before" : "after";
  }

  return (
    <div data-slot="panel-frame"
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${def.title} panel. ${selected ? "Selected." : "Press Enter for options."}`}
      draggable
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); }
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); onRemove(); }
        if (e.altKey && e.key === "ArrowUp" && canMoveUp) { e.preventDefault(); onMove(-1); }
        if (e.altKey && e.key === "ArrowDown" && canMoveDown) { e.preventDefault(); onMove(1); }
      }}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={(e) => onDragOver(e, sideFor(e))}
      onDrop={onDrop}
      className={cn(
        "group/panel relative min-w-0 cursor-grab rounded-xl outline-2 outline-offset-4 transition-opacity duration-[var(--duration-fast)] ease-standard active:cursor-grabbing",
        "focus-visible:outline-solid focus-visible:outline-ring",
        span === "full" && "@2xl/canvas:col-span-2",
        selected ? "outline-solid outline-primary" : "outline-dashed outline-border hover:outline-primary/50",
        dragging && "opacity-40"
      )}
    >
      {/* The live content, frozen — charts and popovers must not steal the drag. */}
      {/* Top padding makes room for the name tag, so it never covers the panel's own label. */}
      <div data-slot="panel-frame-content" className="@container h-full pointer-events-none select-none pt-5" aria-hidden>
        {children}
      </div>

      {/* Where the panel being dragged will land. */}
      {drop && (
        <span
          className={cn(
            "pointer-events-none absolute z-10 rounded-full bg-primary",
            span === "half"
              ? cn("inset-y-0 w-1", drop === "before" ? "-left-2.5" : "-right-2.5")
              : cn("inset-x-0 h-1", drop === "before" ? "-top-2.5" : "-bottom-2.5")
          )}
        />
      )}

      {/* Name tag, so a panel is identifiable at a glance while editing. */}
      <span className="pointer-events-none absolute -top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-md border border-border bg-background/90 px-2 py-1 text-xs font-semibold text-foreground shadow-raised backdrop-blur-sm">
        <GripVertical className="size-3.5 text-muted-foreground" />
        <Icon className="size-3.5 text-primary-ink" />
        {def.title}
      </span>

      {/* Options for the panel the operator clicked. */}
      {selected && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute -top-4 right-3 z-20 flex cursor-default items-center gap-1 rounded-lg border border-border bg-popover p-1 shadow-floating"
        >
          <Button variant="ghost" size="sm" className="h-7 gap-1 px-2" disabled={!canMoveUp}
            onClick={() => onMove(-1)} aria-label={`Move ${def.title} up`}>
            <ArrowUp className="size-3.5" />
          </Button>
          <Button variant="ghost" size="sm" className="h-7 gap-1 px-2" disabled={!canMoveDown}
            onClick={() => onMove(1)} aria-label={`Move ${def.title} down`}>
            <ArrowDown className="size-3.5" />
          </Button>
          <div className="mx-0.5 h-4 w-px bg-border" />
          <Button variant="ghost" size="sm"
            className="h-7 gap-1.5 px-2 text-severity-critical hover:bg-severity-critical/10 hover:text-severity-critical"
            onClick={onRemove}>
            <EyeOff className="size-3.5" />
            Remove
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Hidden panels. Docked rather than modal: a modal sheet puts an overlay over
 * the page, and the whole point is dragging from here onto the page.
 */
function PanelDrawer({
  hidden, dragSource, onDragStart, onDragEnd, onAdd, onDropRemove,
}: {
  hidden: PanelId[];
  /** Where the current drag started, if one is in progress. */
  dragSource: DragSource | null;
  onDragStart: (e: React.DragEvent, id: PanelId) => void;
  onDragEnd: () => void;
  onAdd: (id: PanelId) => void;
  onDropRemove: (e: React.DragEvent) => void;
}) {
  const [over, setOver] = React.useState(false);
  // Only a panel coming off the dashboard can be dropped here.
  const accepting = dragSource === "board";

  return (
    <aside data-slot="panel-drawer"
      aria-label="Customize dashboard"
      onDragOver={(e) => {
        if (!accepting) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        onDropRemove(e);
      }}
      className={cn(
        "fixed bottom-0 right-0 top-12 z-[var(--z-drawer)] flex w-80 max-w-[85vw] flex-col border-l bg-card shadow-modal transition-colors duration-[var(--duration-fast)] ease-standard",
        over ? "border-severity-critical bg-severity-critical/5" : "border-border"
      )}
    >
      <div data-slot="panel-drawer-header" className="border-b border-border px-4 py-3.5">
        <p className="flex items-center justify-between gap-2 text-base font-bold text-foreground">
          Customize
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-2xs text-muted-foreground">
            {hidden.length}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Drag a panel onto the dashboard, or press Add. Drag one here to remove it.
        </p>
      </div>

      <div data-slot="panel-drawer-list" className="flex-1 space-y-2 overflow-y-auto p-3">
        {accepting && (
          <div className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-3 py-5 text-xs font-semibold transition-colors",
            over ? "border-severity-critical text-severity-critical" : "border-border text-muted-foreground"
          )}>
            <EyeOff className="size-3.5" />
            Drop here to remove
          </div>
        )}

        {hidden.length === 0 && !accepting ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-muted-foreground">
            <LayoutDashboard className="size-5" />
            <p className="text-sm">Every panel is on the dashboard.</p>
            <p className="text-xs">Remove one and it will wait here.</p>
          </div>
        ) : (
          hidden.map((id) => {
            const def = panelDef(id);
            const Icon = def.icon;
            return (
              <div
                key={id}
                draggable
                onDragStart={(e) => onDragStart(e, id)}
                onDragEnd={onDragEnd}
                className="group/item flex cursor-grab items-start gap-2.5 rounded-lg border border-border bg-background p-3 transition-colors hover:border-primary/40 active:cursor-grabbing"
              >
                <GripVertical className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary-ink">
                  <Icon className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{def.title}</p>
                  <p className="mt-0.5 text-2xs leading-snug text-muted-foreground">{def.description}</p>
                  <p className="mt-1 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {def.width === "full" ? "Full width" : "Half width"}
                  </p>
                </div>
                <Button variant="outline" size="sm" className="h-7 shrink-0 gap-1 px-2" onClick={() => onAdd(id)}
                  aria-label={`Add ${def.title} to the dashboard`}>
                  <Plus className="size-3" />
                  Add
                </Button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

/* ── Canvas ───────────────────────────────────────────────────────────── */

function DashboardCanvas({
  layout, setLayout, editing, bodies,
}: {
  layout: PanelId[];
  setLayout: (next: PanelId[]) => void;
  editing: boolean;
  bodies: Record<PanelId, React.ReactNode>;
}) {
  const [selected, setSelected] = React.useState<PanelId | null>(null);
  const [drag, setDrag] = React.useState<{ id: PanelId; source: DragSource } | null>(null);
  const [drop, setDrop] = React.useState<Drop | null>(null);

  const spans = spansFor(layout);
  const hidden = hiddenPanels(layout);

  function startDrag(e: React.DragEvent, id: PanelId, source: DragSource) {
    e.dataTransfer.effectAllowed = "move";
    // Firefox will not start a drag without data.
    e.dataTransfer.setData("text/plain", id);
    setDrag({ id, source });
    setSelected(null);
  }

  function endDrag() {
    setDrag(null);
    setDrop(null);
  }

  function dropAt(target: PanelId | null, side: "before" | "after") {
    if (!drag) return;
    setLayout(placePanel(layout, drag.id, target, side));
    if (drag.source === "drawer") toast.success(`${panelDef(drag.id).title} added`);
    endDrag();
  }

  function remove(id: PanelId) {
    setLayout(layout.filter((p) => p !== id));
    setSelected(null);
    toast(`${panelDef(id).title} hidden`, {
      description: "It's waiting in the Customize drawer.",
      action: { label: "Undo", onClick: () => setLayout(layout) },
    });
  }

  // Leaving edit mode drops the selection with it.
  const activeSelection = editing ? selected : null;

  return (
    <>
      {layout.length === 0 ? (
        <div data-slot="dashboard-canvas-empty"
          onDragOver={(e) => { if (drag) { e.preventDefault(); setDrop({ target: null, side: "after" }); } }}
          onDrop={(e) => { e.preventDefault(); dropAt(null, "after"); }}
          className={cn(
            "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-16 text-center text-muted-foreground transition-colors",
            drop ? "border-primary bg-primary/5" : "border-border"
          )}
        >
          <LayoutDashboard className="size-5" />
          <p className="text-base font-semibold text-foreground">No panels on the dashboard</p>
          <p className="text-sm">
            {editing ? "Drag a panel here from the drawer, or press Add." : "Press Customize to add some back."}
          </p>
        </div>
      ) : (
        /* Columns follow the canvas, not the window — opening the edit drawer
           narrows the canvas and the pairs stack instead of getting crushed. */
        <div data-slot="dashboard-canvas" className="@container/canvas">
        <div data-slot="dashboard-canvas-grid" className={cn("grid grid-cols-1 gap-4 @2xl/canvas:grid-cols-2", editing && "gap-6")}>
          {layout.map((id, i) => (
            <PanelFrame
              key={id}
              id={id}
              span={spans[id]}
              editing={editing}
              selected={activeSelection === id}
              dragging={drag?.id === id}
              drop={drop?.target === id && drag?.id !== id ? drop.side : null}
              onSelect={() => setSelected((s) => (s === id ? null : id))}
              onDragStart={(e) => startDrag(e, id, "board")}
              onDragEnd={endDrag}
              onDragOver={(e, side) => {
                if (!drag) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (drop?.target !== id || drop.side !== side) setDrop({ target: id, side });
              }}
              onDrop={(e) => { e.preventDefault(); dropAt(id, drop?.side ?? "after"); }}
              onMove={(delta) => setLayout(shiftPanel(layout, id, delta))}
              onRemove={() => remove(id)}
              canMoveUp={i > 0}
              canMoveDown={i < layout.length - 1}
            >
              {bodies[id]}
            </PanelFrame>
          ))}

          {/* A landing strip after the last panel, shown only mid-drag. */}
          {editing && drag && (
            <div
              onDragOver={(e) => { e.preventDefault(); if (drop?.target !== null) setDrop({ target: null, side: "after" }); }}
              onDrop={(e) => { e.preventDefault(); dropAt(null, "after"); }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed py-6 text-xs font-semibold transition-colors @2xl/canvas:col-span-2",
                drop?.target === null ? "border-primary bg-primary/5 text-primary-ink" : "border-border text-muted-foreground"
              )}
            >
              <Plus className="size-3.5" />
              Drop here to place at the end
            </div>
          )}
        </div>
        </div>
      )}

      {editing && (
        <PanelDrawer
          hidden={hidden}
          dragSource={drag?.source ?? null}
          onDragStart={(e, id) => startDrag(e, id, "drawer")}
          onDragEnd={endDrag}
          onAdd={(id) => { setLayout([...layout, id]); toast.success(`${panelDef(id).title} added`); }}
          onDropRemove={(e) => {
            e.preventDefault();
            if (drag?.source === "board") remove(drag.id);
            endDrag();
          }}
        />
      )}
    </>
  );
}

/* ── Page ─────────────────────────────────────────────────────────────── */

type DateRange = "today" | "yesterday" | "week" | "month" | "custom";

function shiftDate(iso: string, days: number) {
  // Pure string math against the fixed reference window — keeps the mock deterministic.
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Small eyebrow above the two KPI-strip panels, which have no card header of their own. */
function StripLabel({ children, live }: { children: React.ReactNode; live?: boolean }) {
  return (
    <div className="mb-2 flex items-center gap-1.5">
      {live && <span className="size-1.5 animate-pulse rounded-full bg-success" />}
      <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</p>
    </div>
  );
}

/**
 * PROTOTYPE-ONLY tester hooks, used when this dashboard runs as the Phase 1
 * Dashboard module (its floating State Tester). Phase 1.3 passes none.
 *  - forced: loading / error replace the page; empty keeps the layout with no data.
 *  - forcedHealth: overrides the system health the banner and pill show.
 *  - scale: "many" previews the per-site charts and Sites KPI with 20 sites.
 */
export function CustomDashboard({
  forced = "normal",
  onResolveForced = () => {},
  forcedHealth,
  scale = "normal",
}: { forced?: ForcedState; onResolveForced?: () => void; forcedHealth?: HealthMode; scale?: ScaleMode } = {}) {
  const navigate = useNavigate();
  const emptyMode = forced === "empty";
  const scaleMany = scale === "many";
  const camerasRaw = useCamerasStore((s) => s.cameras);
  const sitesRaw = useSitesStore((s) => s.sites);
  const cameras = emptyMode ? NO_CAMERAS : camerasRaw;
  const sites = emptyMode ? [] : sitesRaw;
  const status = useSystemStatus();

  /* ── Layout + edit mode ──────────────────────────────────────────── */
  const [layout, setLayout] = React.useState<PanelId[]>(loadLayout);
  const [editing, setEditing] = React.useState(false);
  /* The layout as it was when editing began, so Cancel can put it back. */
  const [snapshot, setSnapshot] = React.useState<PanelId[]>(layout);

  function startEditing() {
    setSnapshot(layout);
    setEditing(true);
  }
  /* A removal's Undo belongs to the edit session — once it is saved or
     cancelled, an Undo would change the layout without saving it. */
  function finishEditing() {
    toast.dismiss();
    saveLayout(layout);
    setEditing(false);
    toast.success("Dashboard layout saved");
  }
  function cancelEditing() {
    toast.dismiss();
    setLayout(snapshot);
    setEditing(false);
  }

  /* ── Date filter state ───────────────────────────────────────────── */
  const [dateRange, setDateRange] = React.useState<DateRange>("today");
  const [customFrom, setCustomFrom] = React.useState("");
  const [customTo, setCustomTo] = React.useState("");

  const dateFilters: { key: DateRange; label: string }[] = [
    { key: "today",     label: "Today" },
    { key: "yesterday", label: "Yesterday" },
    { key: "week",      label: "This Week" },
    { key: "month",     label: "This Month" },
  ];

  const dateBounds = React.useMemo<{ from: string; to: string }>(() => {
    if (dateRange === "today")     return { from: REFERENCE_TODAY,             to: REFERENCE_TODAY };
    if (dateRange === "yesterday") return { from: shiftDate(REFERENCE_TODAY, -1), to: shiftDate(REFERENCE_TODAY, -1) };
    if (dateRange === "week")      return { from: shiftDate(REFERENCE_TODAY, -6), to: REFERENCE_TODAY };
    if (dateRange === "month")     return { from: shiftDate(REFERENCE_TODAY, -29), to: REFERENCE_TODAY };
    if (dateRange === "custom" && customFrom && customTo) {
      return customFrom <= customTo ? { from: customFrom, to: customTo } : { from: customTo, to: customFrom };
    }
    return { from: "", to: "" };
  }, [dateRange, customFrom, customTo]);

  const dateLabel =
    dateRange === "custom" && customFrom && customTo ? `${customFrom} → ${customTo}` :
    dateRange === "custom" ? "Custom range" :
    dateFilters.find((f) => f.key === dateRange)?.label ?? "Today";

  /* ── Filtered events / cases ─────────────────────────────────────── */
  const filteredEvents = React.useMemo(() => {
    if (emptyMode) return [];
    if (!dateBounds.from || !dateBounds.to) return MOCK_EVENTS;
    return MOCK_EVENTS.filter((e) => e.date >= dateBounds.from && e.date <= dateBounds.to);
  }, [dateBounds, emptyMode]);

  const filteredCases = React.useMemo(() => {
    if (emptyMode) return [];
    if (!dateBounds.from || !dateBounds.to) return MOCK_CASES;
    return MOCK_CASES.filter((c) => {
      const d = c.createdAt.slice(0, 10);
      return d >= dateBounds.from && d <= dateBounds.to;
    });
  }, [dateBounds, emptyMode]);

  /* ── Derived stats ───────────────────────────────────────────────── */
  const camOnline = cameras.filter((c) => c.status === "online").length;
  const camTotal = cameras.length;
  const eventsInRange = filteredEvents.length;
  const casesOpen = filteredCases.filter((c) => c.status === "open" || c.status === "in-review").length;
  const casesEscalated = filteredCases.filter((c) => c.severity === "critical").length;
  const visitors = React.useMemo(() => visitorStats(cameras), [cameras]);

  const detectionsBySite = React.useMemo(() => {
    // PROTOTYPE-ONLY: 20-site preview — synthetic dataset so the chart shows scale.
    if (scaleMany) {
      return Array.from({ length: 20 }, (_, i) => {
        const critical = i % 5 === 0 ? 1 + (i % 3) : 0;
        const medium = 1 + ((i * 3) % 5);
        const low = 2 + ((i * 2) % 6);
        return { site: `Site ${i + 1}`, critical, medium, low, total: critical + medium + low };
      }).sort((a, b) => b.total - a.total);
    }
    const map = new Map<string, { site: string; critical: number; medium: number; low: number; total: number }>();
    for (const e of filteredEvents) {
      if (!map.has(e.siteDisplay)) {
        map.set(e.siteDisplay, { site: e.siteDisplay, critical: 0, medium: 0, low: 0, total: 0 });
      }
      const row = map.get(e.siteDisplay)!;
      row[e.severity] += 1;
      row.total += 1;
    }
    // PROTOTYPE-ONLY: the mock events cover three sites; two demo sites make
    // five, scaled to the range so they stay in proportion.
    const mult = Math.max(1, Math.round(filteredEvents.length / 5));
    if (filteredEvents.length > 0) {
      DEMO_EXTRA_SITES.forEach(([site, critical, medium, low]) => {
        if (map.has(site)) return;
        const row = { site, critical: critical * mult, medium: medium * mult, low: low * mult, total: 0 };
        row.total = row.critical + row.medium + row.low;
        map.set(site, row);
      });
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, MAX_SITES);
  }, [filteredEvents, scaleMany]);

  // Per-site trend — bucket labels adapt to the selected date range.
  const siteTrend = React.useMemo(() => {
    const buckets =
      dateRange === "today" || dateRange === "yesterday"
        ? ["00:00", "04:00", "08:00", "12:00", "16:00", "20:00", "24:00"]
        : dateRange === "month"
          ? ["Week 1", "Week 2", "Week 3", "Week 4"]
          : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const maxTotal = Math.max(1, ...detectionsBySite.map((s) => s.total));
    return buckets.map((day, di) => {
      const row: Record<string, string | number> = { day };
      detectionsBySite.forEach((s, si) => {
        const peak = 6 + (s.total / maxTotal) * 18;
        const wave = (Math.sin((di + si * 1.6) * 0.9) + 1) / 2;
        row[s.site] = Math.round(peak * (0.4 + 0.6 * wave));
      });
      return row;
    });
  }, [detectionsBySite, dateRange]);

  /* The chart's site picks (and their colours) belong to one date range:
     switching range starts from that range's top three again. Keyed by range
     rather than reset in an effect, so there is no render where the old picks show. */
  const [sitePicks, setSitePicks] = React.useState<{ range: DateRange; colors: Record<string, string> } | null>(null);
  const chartSites: Record<string, string> =
    sitePicks?.range === dateRange ? sitePicks.colors : chartColors(detectionsBySite.slice(0, 3).map((s) => s.site));
  /* "Show all" plots every site; picks are kept, so unticking returns to them. */
  const [showAllSites, setShowAllSites] = React.useState(false);
  // Picked sites keep their colours; the rest take the free ones.
  const allSiteColors = chartColors(detectionsBySite.map((s) => s.site), chartSites);
  const plottedSites = showAllSites ? allSiteColors : chartSites;
  const toggleChartSite = (site: string) => {
    if (showAllSites) {
      // Leaving "Show all" by clicking a site: keep every other site on.
      setShowAllSites(false);
      setSitePicks({ range: dateRange, colors: Object.fromEntries(Object.entries(allSiteColors).filter(([k]) => k !== site)) });
      return;
    }
    const current = Object.keys(chartSites);
    let next: string[];
    if (current.includes(site)) {
      if (current.length === 1) return;
      next = current.filter((s) => s !== site);
    } else if (current.length >= MAX_CHART_SITES) {
      toast(`${current[0]} removed — up to ${MAX_CHART_SITES} sites on the chart at once`);
      next = [...current.slice(1), site];
    } else {
      next = [...current, site];
    }
    setSitePicks({ range: dateRange, colors: chartColors(next, chartSites) });
  };

  // Zone areas + per-camera event breakdown
  type ZoneCameraStat = { camera: string; total: number; critical: number; medium: number; low: number };
  type ZoneRow = {
    area: string; site: string; siteKey: string;
    counts: { critical: number; medium: number; low: number };
    total: number;
    cameras: number;
    cameraOffline: boolean;
    cameraStats: ZoneCameraStat[];
  };

  const zoneAreas: ZoneRow[] = React.useMemo(() => {
    const map = new Map<string, ZoneRow>();
    for (const e of filteredEvents) {
      const key = `${e.site}__${e.area}`;
      if (!map.has(key)) {
        map.set(key, {
          area: e.areaDisplay, site: e.siteDisplay, siteKey: e.site,
          counts: { critical: 0, medium: 0, low: 0 }, total: 0,
          cameras: 0, cameraOffline: false, cameraStats: [],
        });
      }
      const row = map.get(key)!;
      row.counts[e.severity] += 1;
      row.total += 1;

      let cs = row.cameraStats.find((s) => s.camera === e.camera);
      if (!cs) {
        cs = { camera: e.camera, total: 0, critical: 0, medium: 0, low: 0 };
        row.cameraStats.push(cs);
      }
      cs.total += 1;
      cs[e.severity] += 1;
    }
    for (const row of map.values()) {
      const camsInArea = cameras.filter((c) => {
        const siteMatch = c.siteName === row.site || c.siteId.includes(row.site.toLowerCase().split(" ")[0]);
        const areaMatch = c.areaName === row.area;
        return siteMatch && areaMatch;
      });
      row.cameras = Math.max(camsInArea.length, row.cameraStats.length);
      row.cameraOffline = camsInArea.length > 0 && camsInArea.every((c) => c.status !== "online");
      row.cameraStats.sort((a, b) => b.total - a.total);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredEvents, cameras]);

  const siteFilterOptions = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const z of zoneAreas) if (!seen.has(z.siteKey)) seen.set(z.siteKey, z.site);
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [zoneAreas]);
  const [zoneSiteFilter, setZoneSiteFilter] = React.useState<string[]>([]);
  const filteredZoneAreas = React.useMemo(() => {
    if (zoneSiteFilter.length === 0) return zoneAreas;
    return zoneAreas.filter((z) => zoneSiteFilter.includes(z.siteKey));
  }, [zoneAreas, zoneSiteFilter]);

  const camerasBySite = (scaleMany
    ? // PROTOTYPE-ONLY: synthetic 20-site dataset to preview the chart at scale.
      Array.from({ length: 20 }, (_, i) => {
        const total = 3 + ((i * 7) % 8);
        const offline = i % 4 === 0 ? 1 + (i % 3) : 0;
        return { name: `Site ${i + 1}`, online: total - offline, offline };
      })
    : [
        ...sites.map((s) => ({
          name: s.name,
          online: cameras.filter((c) => c.siteId === s.id && c.status === "online").length,
          offline: cameras.filter((c) => c.siteId === s.id && c.status !== "online").length,
        })),
        // PROTOTYPE-ONLY: two demo sites so the panel shows five, like Detections by Site.
        ...(cameras.length > 0
          ? DEMO_EXTRA_SITE_CAMERAS.filter(([n]) => !sites.some((s) => s.name === n)).map(([name, online, offline]) => ({ name, online, offline }))
          : []),
      ]
  ).slice(0, MAX_SITES);

  const recentEvents = [...filteredEvents]
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
    .slice(0, 5);
  const recentCases = [...filteredCases]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);
  const recentActivity = emptyMode ? [] : MOCK_ACTIVITY_LOGS.slice(0, 8);

  const sitesTotal = scaleMany ? 20 : sites.length;
  const sitesActive = scaleMany ? 20 : sites.filter((s) => s.status === "active").length;
  const nvrTotal = emptyMode ? 0 : MOCK_NVRS.length;
  const nvrOnline = emptyMode ? 0 : MOCK_NVRS.filter((n) => n.status === "online").length;
  /* Deployed models: online while any camera runs them (the same counts Model Deployment publishes). */
  const modelCounts = useModelStatusStore((s) => s.counts);
  const modelsOnline = emptyMode ? 0 : modelCounts.active;
  const modelsTotal = emptyMode ? 0 : modelCounts.active + modelCounts.offline;

  /* ── System health ───────────────────────────────────────────────────
     Read from the same hook as the top-bar status menu, so the pill and the
     banner can never disagree with it. The banner names the worst group. */
  // A forced health (Phase 1 State Tester) wins; the banner then names the
  // least healthy group, since no group may actually be at the forced level.
  const systemStatus = forcedHealth ?? status.overall;
  const statusPresentation = SYSTEM_HEALTH_PRESENTATION[systemStatus];
  const healthGroups = [
    { label: "cameras", g: status.cameras },
    { label: "NVRs", g: status.nvrs },
    { label: "servers", g: status.servers },
  ] as const;
  const worstGroup =
    healthGroups.find(({ g }) => g.health === systemStatus) ??
    (forcedHealth && forcedHealth !== "healthy" ? healthGroups.find(({ g }) => g.health !== "healthy") ?? healthGroups[0] : undefined);
  const [alertAcknowledged, setAlertAcknowledged] = React.useState(false);
  // Re-show the banner when the tester's health changes.
  const [shownHealth, setShownHealth] = React.useState(forcedHealth);
  if (shownHealth !== forcedHealth) {
    setShownHealth(forcedHealth);
    setAlertAcknowledged(false);
  }
  const showAlertBanner = systemStatus !== "healthy" && !!worstGroup && !alertAcknowledged;

  /* ── Panel bodies ─────────────────────────────────────────────────── */

  const bodies: Record<PanelId, React.ReactNode> = {
    status: (
      /* Sized by container, not viewport: the edit drawer narrows the page
         without the window changing, and viewport breakpoints would crush it.
         Side by side, the groups grow 4 : 2 from a basis equal to their inner
         gaps (three and one gap-3), so all six cards come out the same width. */
      <div data-slot="custom-dashboard-page-kpis" className="flex flex-col gap-4 @2xl:flex-row">
        <div className="min-w-0 @2xl:flex-[4_4_36px]">
          <StripLabel live>Live status</StripLabel>
          <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-4">
            <KpiCard label="Sites" value={sitesTotal} sub={`${sitesActive} active`} tone="primary"
              onClick={() => navigate("/site/overview")} />
            <KpiCard label="Cameras"
              value={<>{camOnline}<span className="text-md text-muted-foreground"> / {camTotal}</span></>}
              sub={`${camTotal - camOnline} offline`} tone="success" onClick={() => navigate("/site/cameras")} />
            <KpiCard label="NVR Devices"
              value={<>{nvrOnline}<span className="text-md text-muted-foreground"> / {nvrTotal}</span></>}
              sub={`${nvrTotal - nvrOnline} offline`} tone="violet" onClick={() => navigate("/site/nvr")} />
            {/* Opens Model Deployment on its Models tab. */}
            <KpiCard label="Models"
              value={<>{modelsOnline}<span className="text-md text-muted-foreground"> / {modelsTotal}</span></>}
              sub={`${modelsTotal - modelsOnline} offline`} tone="info" onClick={() => navigate("/deployment?tab=models")} />
          </div>
        </div>
        <div className="hidden w-px self-stretch bg-border @2xl:block" />
        <div className="min-w-0 @2xl:flex-[2_2_12px]">
          <StripLabel>Period · {dateLabel}</StripLabel>
          <div className="grid grid-cols-2 gap-3">
            <KpiCard label="Events" value={eventsInRange} sub={dateLabel} tone="info"
              onClick={() => navigate("/detection-feed")} />
            <KpiCard label="Open Cases" value={casesOpen} sub={`${casesEscalated} critical`} tone="severity-critical"
              onClick={() => navigate("/incidents")} />
          </div>
        </div>
      </div>
    ),
    visitors: (
      <div data-slot="custom-dashboard-page-visitors">
        <StripLabel live>Visitor counts · all cameras</StripLabel>
        <VisitorKpis stats={visitors} statusColumns />
      </div>
    ),
    "reid-map": <ReidMapPanel />,
    detections: (
      <Section
        title="Detections by Site — Severity Breakdown"
        action={
          <Button variant="secondary" className="gap-1.5" onClick={() => navigate("/detection-feed")}>
            <TriangleAlert className="size-3.5" />
            View feed
          </Button>
        }
      >
        {detectionsBySite.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm italic text-muted-foreground">No detections recorded in this range.</p>
        ) : (
          <>
            {/* Option A: the trend chart beside every site, ranked. A row puts its
                site on the chart; the list shows at most five sites. */}
            <div data-slot="site-detections" className="grid grid-cols-1 gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
              <div data-slot="site-detections-chart" className="h-[290px] min-w-0">
                <LineChart
                  data={siteTrend}
                  xKey="day"
                  series={Object.entries(plottedSites).map(([site, color]) => ({ key: site, label: site, color }))}
                  dots
                  yAxis={{ show: true }}
                  className="h-full"
                />
              </div>
              <SiteRankList
                sites={detectionsBySite}
                colors={plottedSites}
                onToggle={toggleChartSite}
                showAll={showAllSites}
                onShowAllChange={setShowAllSites}
              />
            </div>
          </>
        )}
      </Section>
    ),
    zones: (
      <Section
        title="Zone Areas"
        action={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              <strong className="text-foreground">{filteredZoneAreas.length}</strong> area{filteredZoneAreas.length === 1 ? "" : "s"}
            </span>
            <SiteMultiSelect options={siteFilterOptions} selected={zoneSiteFilter} onChange={setZoneSiteFilter} />
          </div>
        }
      >
        {filteredZoneAreas.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm italic text-muted-foreground">
            {zoneSiteFilter.length > 0 ? "No zones match the selected sites." : "No detections recorded in this range."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {filteredZoneAreas.map((z) => {
              return (
                <Popover key={`${z.site}-${z.area}`}>
                  <PopoverTrigger asChild>
                    <ItemButton
                      variant="plain"
                      className="group flex flex-col items-stretch gap-1 rounded-lg border border-border bg-background px-2.5 py-2 text-left transition-colors hover:border-primary/40"
                    >
                      <div className="flex items-center gap-1.5">
                        <MapPin className="size-3 flex-shrink-0 text-muted-foreground" />
                        <TruncatedText text={z.area} className="min-w-0 flex-1 text-xs font-semibold text-foreground" />
                      </div>
                      <TruncatedText text={z.site} className="text-2xs text-muted-foreground" />
                      <div className="mt-0.5 flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-baseline gap-1 font-mono">
                          <span className="text-lg font-bold leading-none text-foreground">{z.total}</span>
                          <span className="text-2xs text-muted-foreground">incident{z.total === 1 ? "" : "s"}</span>
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-3xs text-muted-foreground">
                          <Video className="size-2.5" />
                          {z.cameras}
                        </span>
                      </div>
                    </ItemButton>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-72 p-0">
                    <div className="border-b border-border px-3 py-2.5">
                      <p className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                        <MapPin className="size-3 text-muted-foreground" />
                        {z.area}
                      </p>
                      <p className="mt-0.5 text-2xs text-muted-foreground">{z.site}</p>
                      <div className="mt-1.5 flex items-center gap-3 text-2xs">
                        <span className="font-mono"><strong className="text-foreground">{z.total}</strong> incidents</span>
                        <span className="inline-flex items-center gap-0.5"><span className="size-1.5 rounded-full bg-severity-critical" />{z.counts.critical}</span>
                        <span className="inline-flex items-center gap-0.5"><span className="size-1.5 rounded-full bg-warning" />{z.counts.medium}</span>
                        <span className="inline-flex items-center gap-0.5"><span className="size-1.5 rounded-full bg-info" />{z.counts.low}</span>
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto p-1.5">
                      <p className="px-2 py-1 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">Cameras</p>
                      {z.cameraStats.length === 0 ? (
                        <p className="px-2 py-3 text-center text-xs italic text-muted-foreground">No camera-attributed events.</p>
                      ) : z.cameraStats.map((cs) => (
                        <div key={cs.camera} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/60">
                          <Video className="size-3 flex-shrink-0 text-muted-foreground" />
                          <TruncatedText text={cs.camera} className="min-w-0 flex-1 text-sm font-semibold text-foreground" />
                          <span className="inline-flex items-center gap-1.5 text-2xs text-muted-foreground">
                            {cs.critical > 0 && <span className="inline-flex items-center gap-0.5"><span className="size-1.5 rounded-full bg-severity-critical" />{cs.critical}</span>}
                            {cs.medium   > 0 && <span className="inline-flex items-center gap-0.5"><span className="size-1.5 rounded-full bg-warning" />{cs.medium}</span>}
                            {cs.low      > 0 && <span className="inline-flex items-center gap-0.5"><span className="size-1.5 rounded-full bg-info" />{cs.low}</span>}
                            <span className="ml-1 font-mono font-bold text-foreground">{cs.total}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-border px-3 py-2">
                      <Button variant="secondary" className="gap-1.5 w-full" onClick={() => navigate("/detection-feed")}>
                        <TriangleAlert className="size-3.5" />
                        View events for this zone
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              );
            })}
          </div>
        )}
      </Section>
    ),
    "recent-detections": (
      <Section title="Recent Detections"
        action={<Button variant="secondary" className="gap-1.5" onClick={() => navigate("/detection-feed")}>
          <TriangleAlert className="size-3.5" />
          View all
        </Button>}>
        <div className="space-y-2">
          {recentEvents.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm italic text-muted-foreground">No detections in this range.</p>
          ) : recentEvents.map((e) => {
            const sv = SEV_STYLES[e.severity];
            return (
              // The whole card opens the detection; the linked-case chip stays its own
              // button above that full-card target (buttons can't nest).
              <div key={e.id} data-slot="recent-detection-card"
                className="relative flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 transition-colors hover:border-muted-foreground/30 hover:bg-muted/40"
                style={{ borderLeftWidth: 3, borderLeftColor: `var(--severity-${e.severity})` }}>
                <ItemButton variant="plain"
                  onClick={() => navigate(`/detection-feed/${e.id}`)}
                  aria-label={`Open detection: ${e.typeLabel}, ${e.time}`}
                  className="absolute inset-0 h-full w-full rounded-lg"
                />
                <span className={cn("inline-flex items-center gap-1 rounded-full border border-current px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wider", sv.bg, sv.text)}>
                  {sv.label}
                </span>
                <div className="min-w-0 flex-1">
                  <TruncatedText text={e.typeLabel} className="text-base font-semibold text-foreground" />
                  <TruncatedText text={e.summary} className="text-xs text-muted-foreground" />
                </div>
                {e.caseId && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={(ev) => { ev.stopPropagation(); navigate(`/incidents/${e.caseId}`); }}
                    title={`Linked to ${e.caseId}`}
                    className="relative inline-flex h-auto flex-shrink-0 items-center rounded-full border border-info/30 bg-info/15 px-1.5 py-0.5 font-mono text-2xs font-semibold text-info transition-colors hover:bg-info/25"
                  >
                    {e.caseId}
                  </Button>
                )}
                <span className="font-mono text-2xs text-muted-foreground">{e.time}</span>
              </div>
            );
          })}
        </div>
      </Section>
    ),
    cases: (
      <Section title="Incident Cases"
        action={<Button variant="secondary" className="gap-1.5" onClick={() => navigate("/incidents")}>
          <FolderOpen className="size-3.5" />
          View all
        </Button>}>
        <div className="space-y-2">
          {recentCases.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm italic text-muted-foreground">No cases in this range.</p>
          ) : recentCases.map((c) => {
            const sv = SEV_STYLES[c.severity];
            return (
              <ItemButton key={c.id} variant="plain" data-slot="recent-case-card"
                onClick={() => navigate(`/incidents/${c.id}`)}
                aria-label={`Open case ${c.id}: ${c.title}`}
                className="flex w-full items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-left transition-colors hover:border-muted-foreground/30 hover:bg-muted/40">
                <div className="flex size-8 flex-shrink-0 items-center justify-center rounded-lg bg-muted">
                  <FolderOpen className="size-3.5 text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <TruncatedText text={c.title} className="text-base font-semibold text-foreground" />
                  <TruncatedText
                    text={`${c.id} · ${c.siteDisplay} · ${c.assignedTo.name}`}
                    className="text-xs text-muted-foreground"
                  />
                </div>
                <span className={cn("inline-flex items-center gap-1 rounded-full border border-current px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wider", sv.bg, sv.text)}>
                  {sv.label}
                </span>
              </ItemButton>
            );
          })}
        </div>
      </Section>
    ),
    "cameras-by-site": (
      <Section title="Cameras by Site"
        action={<Button variant="secondary" className="gap-1.5" onClick={() => navigate("/site/overview")}>
          <Building2 className="size-3.5" />
          Sites
        </Button>}>
          {/* A ranked list of the sites (at most five), most offline cameras first. */}
          <SiteCameraList sites={camerasBySite} />
      </Section>
    ),
    activity: (
      <Section
        title="Recent Activity Log"
        action={
          <Button variant="secondary" className="gap-1.5" onClick={() => navigate("/activity-logs")}>
            <ScrollText className="size-3.5" />
            View full log
          </Button>
        }
      >
        {/* Height matches the Cameras by Site chart (h-[260px] + ~24px legend = ~300px) */}
        <div className="-mx-4 -my-4">
          <div className="grid grid-cols-[96px_140px_1fr] gap-4 border-b border-border bg-muted/30 px-4 py-2">
            <p className="text-3xs font-semibold uppercase tracking-widest text-muted-foreground">When</p>
            <p className="text-3xs font-semibold uppercase tracking-widest text-muted-foreground">Type</p>
            <p className="text-3xs font-semibold uppercase tracking-widest text-muted-foreground">Activity</p>
          </div>
          <div tabIndex={0} aria-label="Recent activity" className="h-[268px] overflow-y-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {recentActivity.map((a) => {
              const ks = ACTIVITY_KIND_STYLES[a.kind];
              return (
                <div
                  key={a.id}
                  className="grid grid-cols-[96px_140px_1fr] gap-4 border-b border-border/60 px-4 py-2.5 last:border-b-0 hover:bg-muted/20"
                >
                  <div className="min-w-0">
                    <TruncatedText text={a.whenRelative} className="font-mono text-2xs text-muted-foreground" />
                    <TruncatedText text={a.module} className="mt-0.5 text-2xs text-muted-foreground" />
                  </div>
                  <div>
                    <span
                      className={cn(
                        "inline-flex w-fit max-w-full items-center truncate whitespace-nowrap rounded px-1.5 py-0.5 text-3xs font-bold uppercase tracking-wider",
                        ks.bg,
                        ks.text
                      )}
                    >
                      {ACTIVITY_KIND_LABELS[a.kind]}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm leading-snug text-foreground">
                      <span className="font-semibold">{a.actor.name}</span>{" "}
                      <span className="text-muted-foreground">{a.text}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Section>
    ),
  };

  // PROTOTYPE-ONLY: loading & error replace the page; "empty" falls through and
  // renders the full layout with empty data.
  if (forced === "loading" || forced === "error") {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader>
          <PageHeader.Content>
            <PageHeader.Title>Dashboard</PageHeader.Title>
          </PageHeader.Content>
        </PageHeader>
        {forced === "loading" ? <DashboardSkeleton /> : <ErrorState onRetry={onResolveForced} />}
      </div>
    );
  }

  return (
    /* While editing, the docked drawer covers the right edge — pad the page
       so no panel sits underneath it. */
    <div data-slot="custom-dashboard-page" className={cn(
      "flex flex-col gap-4 transition-[padding] duration-[var(--duration-normal)] ease-standard",
      editing && "sm:pr-80"
    )}>
      {showAlertBanner && worstGroup && (
        <div data-slot="custom-dashboard-page-alert-banner"
          className={cn(
            "flex items-start gap-3 rounded-xl border px-4 py-3",
            systemStatus === "critical"
              ? "border-severity-critical/40 bg-severity-critical/[0.06]"
              : "border-warning/40 bg-warning/[0.06]"
          )}
        >
          <TriangleAlert
            className={cn(
              "mt-0.5 size-4 flex-shrink-0",
              systemStatus === "critical" ? "text-severity-critical" : "text-warning"
            )}
          />
          <div className="min-w-0 flex-1 text-base">
            <span className={cn("font-semibold", systemStatus === "critical" ? "text-severity-critical" : "text-warning")}>
              Alert · {statusPresentation.label}
            </span>
            <span className="ml-1 text-muted-foreground">
              <strong className="text-foreground">{worstGroup.g.online} of {worstGroup.g.total}</strong>{" "}
              {worstGroup.label} online
              {worstGroup.g.degraded > 0 && <>, {worstGroup.g.degraded} degraded</>}. Check Device Health for details.
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setAlertAcknowledged(true)}
            className="size-auto flex-shrink-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
            aria-label="Dismiss alert"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      )}

      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>Dashboard</PageHeader.Title>
        </PageHeader.Content>
        <PageHeader.Actions>
          {!editing && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={startEditing}>
              <Pencil className="size-3.5" />
              Customize
            </Button>
          )}
        </PageHeader.Actions>
      </PageHeader>

      {/* Edit bar — stays on screen while the operator scrolls the panels. */}
      {editing && (
        <div data-slot="custom-dashboard-page-edit-bar" className="sticky top-0 z-[var(--z-sticky)] flex flex-wrap items-center gap-3 rounded-xl border border-primary bg-card px-4 py-3 shadow-floating">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-fill text-primary-foreground">
            <Pencil className="size-4" />
          </div>
          <div className="min-w-60 flex-1">
            <p className="text-base font-semibold text-foreground">Customizing your dashboard</p>
            <p className="text-xs text-muted-foreground">
              Drag a panel to move it · click it to move or remove · drag hidden panels in from the drawer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground"
              disabled={layout.join() === DEFAULT_LAYOUT.join()}
              onClick={() => { setLayout(DEFAULT_LAYOUT); toast("Layout reset to default"); }}>
              <RotateCcw className="size-3.5" />
              Reset
            </Button>
            <Button variant="outline" size="sm" onClick={cancelEditing}>Cancel</Button>
            {/* Nothing to save until the layout differs from where editing began. */}
            <Button size="sm" className="gap-1.5" onClick={finishEditing} disabled={layout.join() === snapshot.join()}>
              <Check className="size-3.5" />
              Done
            </Button>
          </div>
        </div>
      )}

      {/* The range drives every panel, so it stays above them rather than being one. */}
      <DateRangeBar
        presets={dateFilters}
        active={dateRange}
        onSelect={(k) => setDateRange(k as DateRange)}
        customFrom={customFrom}
        customTo={customTo}
        onCustomChange={(f, t) => { setCustomFrom(f); setCustomTo(t); }}
        onCustomApply={(f, t) => { setCustomFrom(f); setCustomTo(t); }}
        onCustomReset={() => { setCustomFrom(""); setCustomTo(""); setDateRange("today"); }}
        showingLabel={
          <>
            Showing <strong className="text-foreground">{dateLabel}</strong>
            <span className="ml-2 text-muted-foreground">· {eventsInRange} event{eventsInRange === 1 ? "" : "s"}</span>
          </>
        }
      />

      <DashboardCanvas layout={layout} setLayout={setLayout} editing={editing} bodies={bodies} />
    </div>
  );
}
