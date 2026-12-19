/* Model (Re-ID) Module — Live Monitoring.

   Its own copy of the Phase 1.3 Live Monitoring (SyncPlaybackMonitoring.tsx),
   so the Re-ID module can change without touching the Phase 1.3 proposal.
   Shared building blocks (players, playback controls, visitor stats) are still
   imported from the Phase 1.3 folder. */

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MapPin,
  PanelRightClose,
  PanelRightOpen,
  Map as MapIcon,
  Pause,
  Play,
  Radio,
  RotateCcw,
  RotateCw,
  Search,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@accel/ui/components/ui/tabs";
import { Input } from "@accel/ui/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { cn } from "@accel/ui/lib/utils";
import { useCamerasStore } from "@/stores/useCamerasStore";
import { useSitesStore } from "@/stores/useSitesStore";
import type { CameraData } from "@/types/cameras";
import {
  BUFFER_SEC,
  LIVE_STATE,
  SPEEDS,
  detCount,
  fmtOffset,
  isZoomed,
  timestampAt,
  type PlaybackState,
} from "@accel/ui/lib/playback";
import { ScrubTrack, ZoomSurface } from "@accel/ui/components/shared/PlaybackControls";
import { CameraFrameLayer, CameraPlayerModal, OfflineFrameLayer, TilePlayerBar } from "../cameraPlayer";
import { FloatingBar } from "@accel/ui/components/shared/FloatingBar";
import { mapForCamera, useReidMapsStore } from "./reidMaps";
import { allTrackStates, type TrackState } from "./weaponTracks";
import { TrackingPanel, WeaponBadges } from "./ReidTracking";
import { ReidMapModal } from "./ReidMapPanel";
import { DetectionsPanel, ReidTrackingLists, type ReidDetections } from "./ReidDetections";
import { reidPeople, unattendedWeapons, weaponAssociations } from "./reidPeople";
import { feedDrawerPath, useLiveDetectionsStore, type LiveDetection } from "./liveDetections";
import { ItemButton } from "@accel/ui/components/ui/item";

/* Live Monitoring, rebuilt for the Phase 1.3 synchronised-playback proposal,
   laid out as one camera wall: sites · grid view · search, then the grid,
   with an optional Cameras & Tracking panel on the right.

   Two things are new against the shipped page:
   1. Every tile is selectable — hovering reveals a checkbox, and a selection
      bar collects what you picked, matching the pattern on Detection Feed.
   2. Every tile is scrubbable — hovering reveals a player bar with a draggable
      timeline, a LIVE tag and a settings dropdown. Pull the timeline back and
      that tile leaves the live edge on its own; open Playback settings from the
      selection bar and the whole selection moves together instead. */

/* ── Camera tile ─────────────────────────────────────────────────────── */

function CameraTile({
  camera,
  size = "md",
  checked,
  onToggleCheck,
  active,
  onActivate,
  pb,
  onPb,
  now,
  syncing,
  onExpand,
  onOpen,
  overlay,
  "data-panel-camera": panelAnchor,
}: {
  /** Lets the side panel scroll a picked camera into view. */
  "data-panel-camera"?: string;
  camera: CameraData;
  size?: "sm" | "md" | "lg";
  checked: boolean;
  onToggleCheck: () => void;
  active?: boolean;
  onActivate?: () => void;
  pb: PlaybackState;
  onPb: (next: Partial<PlaybackState>) => void;
  now: Date;
  /** Driven by the shared synchronised-playback bar. */
  syncing?: boolean;
  /** Set on tiles too small to zoom inside — swaps zoom for an expand button. */
  onExpand?: () => void;
  /** Clicking anywhere on the tile opens the camera in the expanded view. */
  onOpen?: () => void;
  /** Re-ID weapon badges, stacked under the detection count. */
  overlay?: React.ReactNode;
}) {
  const isOnline = camera.status === "online";
  const count = detCount(camera.id);
  const compact = size === "sm";
  const [zoomArmed, setZoomArmed] = React.useState(false);
  const live = pb.offsetSec <= 0;

  return (
    <div data-slot="camera-tile"
      data-panel-camera={panelAnchor}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-lg border bg-media text-left transition-all",
        checked
          ? "border-primary shadow-[0_0_0_2px_var(--primary)]"
          : active
            ? "border-primary shadow-[0_0_0_1px_var(--primary)]"
            : "border-border hover:border-primary/40"
      )}
    >
      <div data-slot="camera-tile-media" className="relative aspect-video w-full flex-1 overflow-hidden">
        {isOnline ? (
          <>
            {/* Zoom magnifies around the focal point the operator scrolled to. */}
            <CameraFrameLayer camera={camera} zoom={pb.zoom} />
            {count > 0 && !isZoomed(pb.zoom) && (
              <div
                className={cn("absolute border-[1.5px]", count > 2 ? "border-warning" : "border-info")}
                style={{ left: "38%", top: "36%", width: "22%", height: "32%" }}
              />
            )}
          </>
        ) : (
          <>
            <OfflineFrameLayer />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-media/70 text-severity-critical/80">
              <AlertTriangle className="size-5" />
              <span className="text-2xs font-bold uppercase tracking-widest">Offline</span>
            </div>
          </>
        )}

        {/* The whole tile is the click target — online or offline. It picks the
            camera (outline + Re-ID map) and opens it in the expanded view. */}
        {(onActivate || onOpen) && (
          <Button variant="ghost"
            type="button"
            aria-label={onOpen ? `Open ${camera.id} in the expanded view` : `Pick ${camera.id} — outline it on the wall and show its Re-ID map`}
            onClick={() => { onActivate?.(); onOpen?.(); }}
            className="h-auto rounded-none border-0 p-0 hover:bg-transparent absolute inset-0 z-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        )}

        {/* Selection checkbox — revealed on hover, pinned open once checked. */}
        <Button variant="ghost" size="icon-xs"
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`Select ${camera.id} for synchronised playback`}
          onClick={(e) => { e.stopPropagation(); onToggleCheck(); }}
          className={cn(
            "absolute left-2 top-2 z-20 flex size-5 items-center justify-center rounded border backdrop-blur-sm transition-opacity duration-[var(--duration-fast)] ease-standard",
            checked
              ? "border-primary bg-primary opacity-100"
              : "border-media-foreground/60 bg-scrim/50 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
          )}
        >
          {checked && <Check className="size-3 text-primary-foreground" strokeWidth={3} />}
        </Button>

        {isOnline && (
          <span
            className={cn(
              "absolute top-2 z-10 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-3xs font-bold uppercase tracking-widest text-media-foreground transition-all",
              live ? "bg-severity-critical/95" : "bg-scrim/70",
              checked ? "left-9" : "left-2 group-hover:left-9"
            )}
          >
            {live ? "Live" : "Playback"}
          </span>
        )}

        {count > 0 && (
          <span className="absolute right-2 top-2 z-10 inline-flex size-5 items-center justify-center rounded-full bg-warning text-2xs font-bold text-status-foreground">
            {count}
          </span>
        )}

        {overlay && <div className="absolute right-2 top-8 z-20 flex flex-col items-end gap-1">{overlay}</div>}

        <span className={cn(
          "absolute bottom-2 left-2 z-10 rounded px-1.5 py-0.5 font-mono backdrop-blur-sm transition-opacity group-hover:opacity-0",
          active ? "bg-primary-fill font-semibold text-primary-foreground" : "bg-scrim/60 text-media-foreground/90",
          compact ? "text-3xs" : "text-2xs",
          !live && "opacity-0"
        )}>
          {camera.id}
        </span>

        {zoomArmed && (
          <ZoomSurface
            zoom={pb.zoom}
            onChange={(z) => onPb({ zoom: z })}
            onExit={() => setZoomArmed(false)}
            compact={compact}
          />
        )}

        {/* Player bar — on hover, or whenever this tile has left the live edge. */}
        {isOnline && (
          <div className={cn(
            "opacity-0 transition-opacity duration-[var(--duration-fast)] ease-standard group-hover:opacity-100 focus-within:opacity-100",
            (!live || syncing) && "opacity-100"
          )}>
            <TilePlayerBar
              camera={camera}
              pb={pb}
              onChange={onPb}
              now={now}
              compact={compact}
              readOnly={syncing}
              zoomArmed={zoomArmed}
              onArmZoom={() => setZoomArmed(true)}
              onExitZoom={() => setZoomArmed(false)}
              onExpand={onExpand}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Camera wall ─────────────────────────────────────────────────────── */

/** "auto" fits as many tiles across as the width allows; N is an N×N page. */
type GridOption = "auto" | "1" | "2" | "3" | "4";

const GRID_OPTIONS: { value: GridOption; label: string }[] = [
  { value: "auto", label: "Auto · fit to width" },
  { value: "1", label: "1×1" },
  { value: "2", label: "2×2" },
  { value: "3", label: "3×3" },
  { value: "4", label: "4×4" },
];

function CameraWall({
  cameras, grid, page, activeId, onActivate, checkedIds, onToggleCheck, pbFor, setPb, now, badgesFor,
}: {
  cameras: CameraData[];
  grid: GridOption;
  page: number;
  /** The camera picked in the side panel, or the one the highlighted weapon is in. */
  activeId: string | null;
  onActivate: (id: string) => void;
  checkedIds: string[]; onToggleCheck: (id: string) => void;
  pbFor: (id: string) => PlaybackState;
  setPb: (id: string, next: Partial<PlaybackState>) => void;
  now: Date;
  badgesFor: (cameraId: string) => React.ReactNode;
}) {
  /* Small tiles are too small to zoom inside, so they expand into the pop-up player instead. */
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const expanded = cameras.find((c) => c.id === expandedId) ?? null;

  const n = grid === "auto" ? 0 : Number(grid);
  const perPage = n ? n * n : cameras.length;
  const pageItems = n ? cameras.slice((page - 1) * perPage, page * perPage) : cameras;
  const size = n === 1 ? "lg" : n === 2 ? "md" : "sm";

  if (cameras.length === 0) {
    return (
      <div data-slot="camera-wall-empty" className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-16 text-muted-foreground">
        <Search className="size-5" />
        <p className="text-sm">No cameras match these filters.</p>
      </div>
    );
  }

  return (
    <>
      <div data-slot="camera-wall"
        className={cn(
          "grid gap-3",
          n === 0 && "grid-cols-[repeat(auto-fill,minmax(220px,1fr))]",
          n === 1 && "grid-cols-1",
          n === 2 && "grid-cols-1 sm:grid-cols-2",
          n === 3 && "grid-cols-2 lg:grid-cols-3",
          n === 4 && "grid-cols-2 lg:grid-cols-4"
        )}
      >
        {pageItems.map((c) => (
          <div key={c.id} data-wall-camera={c.id} className="scroll-mt-4">
            <CameraTile
              camera={c}
              size={size}
              checked={checkedIds.includes(c.id)}
              onToggleCheck={() => onToggleCheck(c.id)}
              active={c.id === activeId}
              onActivate={() => onActivate(c.id)}
              pb={pbFor(c.id)}
              onPb={(next) => setPb(c.id, next)}
              now={now}
              onExpand={n === 1 ? undefined : () => setExpandedId(c.id)}
              onOpen={() => setExpandedId(c.id)}
              overlay={badgesFor(c.id)}
            />
          </div>
        ))}
        {/* A fixed grid keeps its shape on the last page. */}
        {n > 1 &&
          Array.from({ length: Math.max(0, perPage - pageItems.length) }).map((_, i) => (
            <div key={`empty-${i}`} className="aspect-video rounded-lg border border-dashed border-border bg-muted/20" />
          ))}
      </div>

      <CameraPlayerModal
        camera={expanded}
        open={!!expanded}
        onClose={() => setExpandedId(null)}
        pb={expanded ? pbFor(expanded.id) : LIVE_STATE}
        onPb={(next) => expanded && setPb(expanded.id, next)}
        now={now}
      />
    </>
  );
}

/* ── Side panel — Cameras & Tracking ─────────────────────────────────── */

function CategoryChip({ label, count, active, muted }: { label: string; count: number; active?: boolean; muted?: boolean }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-2xs font-semibold",
      active ? "border-primary/40 bg-primary/15 text-primary-ink"
        : muted ? "border-border bg-muted text-muted-foreground"
          : "border-warning/30 bg-warning/15 text-warning"
    )}>
      {label} <strong>{count}</strong>
    </span>
  );
}

type PanelTab = "cameras" | "tracking" | "detections";

function SidePanel({
  cameras, activeId, onActivate, tab, setTab, showTracking, showCameras, panelName, trackCount, trackingPanel, detectionCount, detectionsPanel,
  detectionsLabel = "Detections", slideIn = false, footer,
  checkedIds, onToggleCheck, pbFor, setPb, now, badgesFor,
}: {
  cameras: CameraData[];
  activeId: string | null;
  onActivate: (id: string) => void;
  tab: PanelTab;
  setTab: (t: PanelTab) => void;
  /** False hides the Tracking tab. */
  showTracking: boolean;
  /** False hides the Cameras tab. */
  showCameras: boolean;
  panelName: string;
  trackCount: number;
  trackingPanel: React.ReactNode;
  detectionCount: number;
  detectionsPanel: React.ReactNode;
  /** The detections tab's name — "Activity log" on the RE-ID Update page. */
  detectionsLabel?: string;
  /** Slides in from the right when it opens (the split layout). */
  slideIn?: boolean;
  /** Pinned under both tabs' content — the Re-ID map on RE-ID Update. */
  footer?: React.ReactNode;
  checkedIds: string[];
  onToggleCheck: (id: string) => void;
  pbFor: (id: string) => PlaybackState;
  setPb: (id: string, next: Partial<PlaybackState>) => void;
  now: Date;
  badgesFor: (cameraId: string) => React.ReactNode;
}) {
  /* Panel tiles are too small to zoom inside, so they expand into the pop-up player. */
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const expanded = cameras.find((c) => c.id === expandedId) ?? null;

  const bySite = cameras.reduce<Record<string, { siteName: string; areas: Record<string, { areaName: string; cams: CameraData[] }> }>>((acc, c) => {
    if (!acc[c.siteId]) acc[c.siteId] = { siteName: c.siteName, areas: {} };
    if (!acc[c.siteId].areas[c.areaId]) acc[c.siteId].areas[c.areaId] = { areaName: c.areaName, cams: [] };
    acc[c.siteId].areas[c.areaId].cams.push(c);
    return acc;
  }, {});
  const onlineCount = cameras.filter((c) => c.status === "online").length;
  const offlineCount = cameras.length - onlineCount;
  const siteCount = Object.keys(bySite).length;

  const tabs = (["cameras", "tracking", "detections"] as PanelTab[])
    .filter((t) => (showTracking || t !== "tracking") && (showCameras || t !== "cameras"));

  return (
    /* On desktop the panel is laid over its grid cell, so the wall alone sets the
       row's height and the panel's list scrolls inside it — the two end flush. */
    <div
      data-slot="side-panel"
      className={cn(
        "relative lg:min-h-[420px]",
        slideIn && "animate-in fade-in-0 slide-in-from-right-8 duration-[var(--duration-normal)] ease-emphasized"
      )}
    >
      <aside
        aria-label={panelName}
        className="flex max-h-[80vh] min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card lg:absolute lg:inset-0 lg:max-h-none"
      >
        {tabs.length > 1 ? (
        <Tabs data-slot="side-panel-tabs" value={tab} onValueChange={(v) => setTab(v as PanelTab)} className="flex-shrink-0 gap-0">
          <TabsList variant="line" aria-label="Side panel" className="w-full items-stretch rounded-none border-b border-border p-0 group-data-[orientation=horizontal]/tabs:h-auto gap-0">
          {tabs.map((t) => (
            <TabsTrigger
              key={t}
              value={t}
              className="h-auto rounded-none border-0 border-b-2 border-transparent -mb-px gap-1.5 py-2.5 font-semibold text-muted-foreground hover:text-foreground after:hidden data-[state=active]:border-primary data-[state=active]:text-foreground dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-primary text-xs"
            >
              {t === "cameras" && "Cameras"}
              {t === "tracking" && "Tracking"}
              {t === "detections" && detectionsLabel}
              {t === "tracking" && trackCount > 0 && (
                <span className="rounded-full bg-severity-critical/15 px-1.5 text-3xs font-bold text-severity-critical">{trackCount}</span>
              )}
              {t === "detections" && detectionCount > 0 && (
                <span className="rounded-full bg-warning/15 px-1.5 text-3xs font-bold text-warning">{detectionCount}</span>
              )}
            </TabsTrigger>
          ))}
          </TabsList>
        </Tabs>
        ) : (
          /* One tab is not a choice — it is just the panel's heading. */
          <div className="flex flex-shrink-0 items-center gap-1.5 border-b border-border px-3 py-2.5 text-xs font-semibold text-foreground">
            {detectionsLabel}
            {detectionCount > 0 && (
              <span className="rounded-full bg-warning/15 px-1.5 text-3xs font-bold text-warning">{detectionCount}</span>
            )}
          </div>
        )}

        {tab === "tracking" ? (
          <div className="flex min-h-0 flex-1 flex-col">{trackingPanel}</div>
        ) : tab === "detections" ? (
          detectionsPanel
        ) : (
          <>
            <div className="flex-shrink-0 border-b border-border px-3 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Cameras · {siteCount === 1 ? Object.values(bySite)[0].siteName : `${siteCount} sites`}
                </p>
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">{cameras.length}</strong> · <strong className="text-success">{onlineCount}</strong> on
                  {offlineCount > 0 && <> · <strong className="text-severity-critical">{offlineCount}</strong> off</>}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <CategoryChip label="All" count={cameras.length} active />
                <CategoryChip label="Incident Detected" count={cameras.filter((c) => detCount(c.id) > 0).length} />
                <CategoryChip label="Offline" count={offlineCount} muted />
              </div>
              <p className="mt-2 text-2xs text-muted-foreground">Click a camera to find it on the wall.</p>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
              {cameras.length === 0 && (
                <p className="py-8 text-center text-xs text-muted-foreground">No cameras match these filters.</p>
              )}
              {Object.entries(bySite).map(([siteId, siteData]) => (
                <div key={siteId} className="space-y-1.5">
                  {Object.entries(siteData.areas).map(([areaKey, group]) => (
                    <details key={areaKey} open className="group/area">
                      <summary className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1.5 hover:bg-muted">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            <ChevronDown className="size-3 -rotate-90 transition-transform group-open/area:rotate-0" />
                            {group.areaName}
                          </p>
                          <p className="ml-4 inline-flex items-center gap-0.5 text-2xs text-muted-foreground">
                            <MapPin className="size-2.5" />
                            {siteData.siteName}
                          </p>
                        </div>
                        <span className="text-2xs text-muted-foreground">{group.cams.length}</span>
                      </summary>
                      <div className="mt-1 grid grid-cols-2 gap-1.5">
                        {group.cams.map((c) => (
                          <CameraTile
                            key={c.id}
                            data-panel-camera={c.id}
                            camera={c}
                            size="sm"
                            checked={checkedIds.includes(c.id)}
                            onToggleCheck={() => onToggleCheck(c.id)}
                            active={c.id === activeId}
                            onActivate={() => onActivate(c.id)}
                            pb={pbFor(c.id)}
                            onPb={(next) => setPb(c.id, next)}
                            now={now}
                            onExpand={() => setExpandedId(c.id)}
                            onOpen={() => setExpandedId(c.id)}
                            overlay={badgesFor(c.id)}
                          />
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        <CameraPlayerModal
          camera={expanded}
          open={!!expanded}
          onClose={() => setExpandedId(null)}
          pb={expanded ? pbFor(expanded.id) : LIVE_STATE}
          onPb={(next) => expanded && setPb(expanded.id, next)}
          now={now}
        />
        {footer}
      </aside>
    </div>
  );
}

/* ── Synchronised grid (after Playback settings is opened) ───────────── */

function SyncGrid({
  cameras, pb, onPb, now, onToggleCheck,
}: {
  cameras: CameraData[];
  pb: PlaybackState;
  onPb: (next: Partial<PlaybackState>) => void;
  now: Date;
  onToggleCheck: (id: string) => void;
}) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const expanded = cameras.find((c) => c.id === expandedId) ?? null;
  // Same tile size as the normal camera wall: up to four across.
  const cols = Math.min(4, Math.max(2, cameras.length));
  return (
    /* Sits in the same card frame as the normal wall; bottom padding keeps the
       last row clear of the floating playback bar. */
    <div data-slot="sync-grid" className="pb-32">
      <div data-slot="sync-grid-tiles" className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {cameras.map((c) => (
          <CameraTile
            key={c.id}
            camera={c}
            size={cols > 2 ? "sm" : "md"}
            checked
            onToggleCheck={() => onToggleCheck(c.id)}
            pb={pb}
            onPb={onPb}
            now={now}
            syncing
            onOpen={() => setExpandedId(c.id)}
          />
        ))}
      </div>

      {/* Expanded from the synchronised grid, the camera stays on the shared timeline. */}
      <CameraPlayerModal
        camera={expanded}
        open={!!expanded}
        onClose={() => setExpandedId(null)}
        pb={pb}
        onPb={onPb}
        now={now}
      />
    </div>
  );
}

/* ── Bottom bars ─────────────────────────────────────────────────────── */

function SelectionBar({ count, onClear, onOpenPlayback }: { count: number; onClear: () => void; onOpenPlayback: () => void }) {
  if (count === 0) return null;
  return (
    <FloatingBar className="flex flex-wrap items-center gap-3 rounded-xl border border-primary bg-card px-4 py-3 shadow-[0_16px_48px_hsl(var(--primary)/0.25)]">
      <div data-slot="selection-bar-summary" className="flex items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-lg bg-primary-fill text-primary-foreground">
          <CheckSquare className="size-3.5" />
        </div>
        <span className="text-base font-semibold text-foreground">
          {count} camera{count > 1 ? "s" : ""} selected
        </span>
      </div>
      <div data-slot="selection-bar-actions" className="ml-auto flex flex-wrap items-center gap-1.5">
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={onClear}>
          <X className="size-3.5" />
          Clear selection
        </Button>
        <div className="mx-1 h-4 w-px bg-border" />
        <Button size="sm" className="gap-1.5" onClick={onOpenPlayback}>
          <SlidersHorizontal className="size-3.5" />
          Playback settings
        </Button>
      </div>
    </FloatingBar>
  );
}

/** The shared transport for synchronised playback — one quiet bar: the
 *  timeline on top, then where it is (left), play controls (centre), and
 *  speed / sound / Go live (right). Leaving playback is the header's Go Back. */
function SyncPlaybackBar({
  count, pb, onChange, now,
}: {
  count: number;
  pb: PlaybackState;
  onChange: (next: Partial<PlaybackState>) => void;
  now: Date;
}) {
  const live = pb.offsetSec <= 0;
  const cams = `${count} camera${count === 1 ? "" : "s"}`;
  return (
    <FloatingBar className="rounded-xl border border-border bg-card px-4 pb-3 pt-3 shadow-floating">
      {/* Shared timeline — 6 hours back to now */}
      <div data-slot="sync-playback-bar-timeline">
        <ScrubTrack
          offsetSec={pb.offsetSec}
          onChange={(v) => onChange({ offsetSec: v })}
          now={now}
          label="Synchronised playback position"
          className="[&_[data-slot=scrub-track-buffer]]:bg-muted [&_[data-slot=scrub-track-playhead]]:scale-100 [&_[data-slot=scrub-track-playhead]]:bg-primary [&_[data-slot=scrub-track-progress]]:bg-primary"
        />
        <div className="mt-0.5 flex justify-between font-mono text-3xs text-muted-foreground">
          <span>−6h</span>
          <span>Now</span>
        </div>
      </div>

      <div data-slot="sync-playback-bar-controls" className="mt-1.5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Where the shared timeline is */}
        <div data-slot="sync-playback-bar-position" className="flex min-w-0 items-center gap-2">
          {live ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-severity-critical/10 px-2 py-0.5 font-mono text-2xs font-semibold text-severity-critical">
              <span className="size-1.5 animate-pulse rounded-full bg-severity-critical" />
              LIVE
            </span>
          ) : (
            <span className="shrink-0 rounded-md bg-warning/10 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
              −{fmtOffset(pb.offsetSec)}
            </span>
          )}
          <span className="truncate text-sm text-muted-foreground">
            {live ? `${cams} in sync` : `${timestampAt(now, pb.offsetSec)} · ${cams}`}
          </span>
        </div>

        {/* Transport */}
        <div data-slot="sync-playback-bar-transport" className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Back 30 seconds"
                onClick={() => onChange({ offsetSec: Math.min(BUFFER_SEC, pb.offsetSec + 30) })}>
                <RotateCcw className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Back 30s</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon" className="rounded-full" aria-label={pb.playing ? "Pause all" : "Play all"}
                onClick={() => onChange({ playing: !pb.playing })}>
                {pb.playing ? <Pause className="size-4" /> : <Play className="size-4" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{pb.playing ? "Pause all" : "Play all"}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Forward 30 seconds" disabled={live}
                onClick={() => onChange({ offsetSec: Math.max(0, pb.offsetSec - 30) })}>
                <RotateCw className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Forward 30s</TooltipContent>
          </Tooltip>
        </div>

        {/* Speed (zoom stays per tile), sound, back to live */}
        <div data-slot="sync-playback-bar-options" className="flex items-center justify-end gap-1">
          <Select value={String(pb.speed)} onValueChange={(v) => onChange({ speed: Number(v) })}>
            <SelectTrigger size="sm" className="w-[4.5rem] border-transparent bg-transparent font-mono text-xs shadow-none hover:bg-muted dark:bg-transparent dark:hover:bg-muted" aria-label="Playback speed">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SPEEDS.map((s) => <SelectItem key={s} value={String(s)}>{s}×</SelectItem>)}
            </SelectContent>
          </Select>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={pb.muted ? "Unmute" : "Mute"}
                onClick={() => onChange({ muted: !pb.muted })}>
                {pb.muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{pb.muted ? "Unmute" : "Mute"}</TooltipContent>
          </Tooltip>
          {!live && (
            <Button variant="outline" size="sm" className="ml-1 gap-1.5"
              onClick={() => onChange({ offsetSec: 0, playing: true, speed: 1 })}>
              <Radio className="size-3.5" />
              Go live
            </Button>
          )}
        </div>
      </div>
    </FloatingBar>
  );
}

/* ── Site selector ───────────────────────────────────────────────────── */

function MultiSiteSelector({ sites, selected, onChange, noun = "site" }: {
  sites: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** What is being picked — "site" or "area" — for the labels. */
  noun?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const allLabel = `All ${noun[0].toUpperCase()}${noun.slice(1)}s`;
  const isAll = selected.length === 0 || selected.length === sites.length;
  const display = isAll
    ? allLabel
    : selected.length === 1 ? sites.find((s) => s.id === selected[0])?.name ?? `1 ${noun}`
      : `${selected.length} ${noun}s`;

  function toggle(id: string) {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else onChange([...selected, id]);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" aria-label={`Filter by ${noun}`} className={cn(
          "inline-flex h-9 items-center justify-between gap-2 rounded-md border bg-background pl-3 pr-2 text-base font-semibold transition-colors",
          open ? "border-primary" : "border-input",
          isAll ? "text-muted-foreground" : "text-foreground"
        )} style={{ minWidth: "160px" }}>
          {display}
          <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-[280px] w-56 overflow-y-auto p-1.5">
        <ItemButton variant="plain" onClick={() => onChange([])}
          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-base text-muted-foreground hover:bg-muted hover:text-foreground">
          <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded border transition-colors",
            isAll ? "border-primary bg-primary" : "border-muted-foreground/40")}>
            {isAll && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
          </div>
          {allLabel}
        </ItemButton>
        <div className="my-1 border-t border-border" />
        {sites.map((s) => {
          const checked = !isAll && selected.includes(s.id);
          return (
            <ItemButton variant="plain" key={s.id} onClick={() => toggle(s.id)}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-base text-muted-foreground hover:bg-muted hover:text-foreground">
              <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded border transition-colors",
                checked ? "border-primary bg-primary" : "border-muted-foreground/40")}>
                {checked && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
              </div>
              {s.name}
            </ItemButton>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

/* ── Page ────────────────────────────────────────────────────────────── */

/** Stable empty list for when tracking is switched off. */
const NO_TRACKS: TrackState[] = [];

export function ReidLiveMonitoring({
  onSelectionChange,
  tracking = true,
  camerasTab = false,
  detectionHref = feedDrawerPath,
  reidUpdate = false,
}: {
  /** Reports how many cameras are selected, so a host page can keep clear of the selection bar. */
  onSelectionChange?: (count: number) => void;
  /**
   * Re-ID weapon tracking — the Tracking tab, the weapon tags on tiles and the
   * map. Off, the page is plain Live Monitoring: cameras and detections only.
   */
  tracking?: boolean;
  /**
   * The Cameras tab in the side panel — a second, grouped list of the wall's
   * cameras. Off by default on every Live Monitoring page: the wall is narrowed
   * with the site and area filters instead, and the panel holds detections
   * (and tracking, when that is on).
   */
  camerasTab?: boolean;
  /** Where a detection's details open. Defaults to the Re-ID module's Detection Feed. */
  detectionHref?: (eventId: string) => string;
  /**
   * The Re-ID update (its own "RE-ID Update" prototype): People (Trainee 01…),
   * Weapon association and Weapon unattended in the Detections tab, and Active
   * person tracks in the Tracking tab. Off, Phase 1.3.3 keeps weapon tracking only.
   */
  reidUpdate?: boolean;
} = {}) {
  const navigate = useNavigate();
  const allCameras = useCamerasStore((s) => s.cameras);
  const sites = useSitesStore((s) => s.sites);

  const [siteFilter, setSiteFilter] = React.useState<string[]>([]);
  const [areaFilter, setAreaFilter] = React.useState<string[]>([]);
  const [search, setSearch] = React.useState("");
  const [grid, setGrid] = React.useState<GridOption>("auto");
  const [page, setPage] = React.useState(1);
  /** The Cameras & Tracking panel on the right — the wall reflows around it. */
  const [panelOpen, setPanelOpen] = React.useState(false);
  /* RE-ID Update: the Re-ID map sits under the panel's tabs, switched on and off from the title row. */
  const [mapShown, setMapShown] = React.useState(true);
  /** The tab the panel opens on, and falls back to. */
  const homeTab: PanelTab = camerasTab ? "cameras" : "detections";
  const [panelTab, setPanelTab] = React.useState<PanelTab>(homeTab);
  /** A camera picked by hand, in the panel or on the wall. */
  const [pickedCameraId, setPickedCameraId] = React.useState<string | null>(null);

  const [checkedIds, setCheckedIds] = React.useState<string[]>([]);
  const [syncMode, setSyncMode] = React.useState(false);
  const [syncPb, setSyncPb] = React.useState<PlaybackState>(LIVE_STATE);
  const [tilePb, setTilePb] = React.useState<Record<string, PlaybackState>>({});

  /* One clock for every tile — synchronised playback only means anything if
     all channels read from the same time base. */
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(i);
  }, []);

  /* ── Live detections — raised app-wide by the top bar's alerts button; listed in the Detections tab ── */
  const detections = useLiveDetectionsStore((s) => s.detections);
  const dismissCard = useLiveDetectionsStore((s) => s.dismissCard);
  /** Opens the event's details drawer in the Detection Feed; its card has done its job. */
  function openDetection(d: LiveDetection) {
    dismissCard(d.id);
    navigate(detectionHref(d.event.id));
  }

  /* ── Re-ID tracking — badges on tiles, the Tracking tab, the enlarged map ── */
  const maps = useReidMapsStore((s) => s.maps);
  const [liveTrackStates, setTrackStates] = React.useState<TrackState[]>(() => allTrackStates(maps, Date.now() / 1000));
  /* With tracking off there are simply no tracks: no tags, no count, no map. */
  const trackStates = tracking ? liveTrackStates : NO_TRACKS;
  /** The weapon highlighted on the map — its camera is outlined on the wall. */
  const [focusId, setFocusId] = React.useState<string | null>(null);
  /** A map picked from the Tracking tab's list. */
  const [manualMapId, setManualMapId] = React.useState<string | null>(null);
  const [mapOpen, setMapOpen] = React.useState(false);
  /* Weapons selected in the enlarged map — it opens with the followed weapon selected. */
  const [mapSelectedIds, setMapSelectedIds] = React.useState<string[]>([]);
  const mapsRef = React.useRef(maps);
  React.useEffect(() => {
    mapsRef.current = maps;
  });
  React.useEffect(() => {
    const tick = window.setInterval(() => setTrackStates(allTrackStates(mapsRef.current, Date.now() / 1000)), 500);
    return () => window.clearInterval(tick);
  }, []);

  const focusState = trackStates.find((x) => x.track.id === focusId) ?? null;
  /* Re-ID people (Trainee 01…), and the one followed from the Detections or Tracking tab. */
  const people = tracking && reidUpdate ? reidPeople(maps, trackStates, now.getTime() / 1000) : [];
  const [focusPersonId, setFocusPersonId] = React.useState<string | null>(null);
  const focusPerson = people.find((p) => p.id === focusPersonId) ?? null;
  /* While a weapon or person is followed, the camera they're in is the active one — it moves as they do. */
  const activeCameraId = focusState
    ? focusState.cameraId ?? focusState.lastCameraId
    : focusPerson
      ? focusPerson.cameraId
      : pickedCameraId;
  const tracksOn = (mapId: string) => trackStates.filter((x) => x.mapId === mapId).length;
  const activeMap = activeCameraId ? mapForCamera(maps, activeCameraId) : null;
  const busiestMap = [...maps].sort((a, b) => tracksOn(b.id) - tracksOn(a.id))[0] ?? null;
  const shownMap =
    (focusState && maps.find((m) => m.id === focusState.mapId)) ||
    (focusPerson && activeMap) ||
    (manualMapId && maps.find((m) => m.id === manualMapId)) ||
    activeMap ||
    busiestMap;

  /** A weapon tag, track row or map dot highlights that weapon; picking it again clears it. */
  function focusWeapon(trackId: string) {
    setFocusPersonId(null);
    if (trackId === focusId) {
      setFocusId(null);
      return;
    }
    setFocusId(trackId);
    setManualMapId(null);
    setPanelOpen(true);
    setPanelTab("tracking");
  }

  /** Scrolls a weapon or person row into view once the Tracking tab has rendered it. */
  function revealTrackRow(key: string) {
    window.setTimeout(() => {
      document.querySelector(`[data-track-key="${key}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);
  }

  /** Follows a trainee: their camera is outlined and their map shown. Picking them again in the list lets go. */
  function focusOnPerson(personId: string, toggle: boolean) {
    if (toggle && personId === focusPersonId) {
      setFocusPersonId(null);
      setFocusId(null);
      return;
    }
    const person = people.find((p) => p.id === personId);
    setFocusPersonId(personId);
    // An armed trainee's weapon is highlighted with them.
    setFocusId(person?.weaponTrackId ?? null);
    setManualMapId(null);
    setPanelOpen(true);
    setPanelTab("tracking");
    revealTrackRow(`person:${personId}`);
  }

  /* The Detections tab's Re-ID sections. Clicking a card shows that item in the Tracking tab. */
  const reidDetections: ReidDetections | undefined = tracking && reidUpdate
    ? {
        people,
        associations: weaponAssociations(trackStates),
        unattended: unattendedWeapons(maps, now.getTime() / 1000),
        // The cards are on the Tracking tab: clicking one follows that trainee, clicking again lets go.
        onShowPerson: (id) => focusOnPerson(id, true),
        // Always follows the weapon — it never un-highlights one already followed.
        onShowWeapon: (id) => {
          if (id !== focusId || focusPersonId) {
            setFocusPersonId(null);
            setFocusId(id);
            setManualMapId(null);
          }
          setPanelOpen(true);
          setPanelTab("tracking");
          revealTrackRow(`weapon:${id}`);
        },
        onShowUnattended: (u) => {
          pickCamera(u.cameraId);
          setPanelOpen(true);
          setPanelTab("tracking");
        },
      }
    : undefined;

  /** Picking a camera by hand takes over from a highlighted weapon and a hand-picked map. */
  function pickCamera(id: string) {
    setPickedCameraId(id);
    setFocusId(null);
    setFocusPersonId(null);
    setManualMapId(null);
    revealOnWall(id);
  }

  const pbFor = React.useCallback((id: string) => tilePb[id] ?? LIVE_STATE, [tilePb]);
  const setPb = React.useCallback((id: string, next: Partial<PlaybackState>) => {
    setTilePb((curr) => ({ ...curr, [id]: { ...(curr[id] ?? LIVE_STATE), ...next } }));
  }, []);

  function toggleCheck(id: string) {
    setCheckedIds((curr) => (curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]));
  }

  const matchesSearch = React.useCallback(
    (c: CameraData) => !search || [c.id, c.name, c.areaName, c.siteName].join(" ").toLowerCase().includes(search.toLowerCase()),
    [search]
  );
  const filteredCameras = React.useMemo(() => {
    return allCameras
      .filter((c) =>
        (siteFilter.length === 0 || siteFilter.includes(c.siteId)) &&
        (areaFilter.length === 0 || areaFilter.includes(c.areaId)) &&
        matchesSearch(c))
      .sort((a, b) => a.id.localeCompare(b.id));
  }, [allCameras, siteFilter, areaFilter, matchesSearch]);

  /* Areas on offer follow the site filter. Two sites can each have an area of
     the same name, so a clashing name carries its site. */
  const areaOptions = React.useMemo(() => {
    const inSites = allCameras.filter((c) => siteFilter.length === 0 || siteFilter.includes(c.siteId));
    const byId = new Map<string, { id: string; name: string; site: string }>();
    inSites.forEach((c) => byId.set(c.areaId, { id: c.areaId, name: c.areaName, site: c.siteName }));
    const list = [...byId.values()];
    return list
      .map((a) => ({ id: a.id, name: list.filter((o) => o.name === a.name).length > 1 ? `${a.name} · ${a.site}` : a.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allCameras, siteFilter]);

  const checkedCameras = filteredCameras.filter((c) => checkedIds.includes(c.id));
  const badgesFor = (id: string) => (
    <WeaponBadges states={trackStates.filter((x) => x.cameraId === id)} pinnedId={focusId} onPin={focusWeapon} />
  );

  /* On the Tracking tab the wall shows only the shown map's cameras — the map is
     an explicit pick, so it reaches past the site filter (search still applies).
     Back on the Cameras tab, the wall is the default view again. */
  const mapView = panelOpen && panelTab === "tracking" && (!reidUpdate || mapShown) && !!shownMap;
  const wallCameras = React.useMemo(
    () =>
      mapView && shownMap
        ? allCameras.filter((c) => shownMap.cameraIds.includes(c.id) && matchesSearch(c)).sort((a, b) => a.id.localeCompare(b.id))
        : filteredCameras,
    [mapView, shownMap, allCameras, matchesSearch, filteredCameras]
  );

  // Paging only applies to a fixed N×N grid; a filter change can shrink the page count under us.
  const n = grid === "auto" ? 0 : Number(grid);
  const perPage = n ? n * n : wallCameras.length;
  const pageCount = n ? Math.max(1, Math.ceil(wallCameras.length / perPage)) : 1;
  const currentPage = Math.min(page, pageCount);
  const shownFrom = wallCameras.length ? (currentPage - 1) * perPage + 1 : 0;
  const shownTo = Math.min(currentPage * perPage, wallCameras.length);

  /** Turns to the camera's page on a fixed grid, then scrolls its tile into view — on the wall and in the panel list. */
  function revealOnWall(id: string) {
    const idx = wallCameras.findIndex((c) => c.id === id);
    if (n && idx >= 0) setPage(Math.floor(idx / perPage) + 1);
    window.requestAnimationFrame(() => {
      document.querySelector(`[data-wall-camera="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      document.querySelector(`[data-panel-camera="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  /* Clearing the selection drops straight back out of playback mode. */
  const inSync = syncMode && checkedCameras.length > 0;

  React.useEffect(() => {
    onSelectionChange?.(checkedIds.length);
  }, [checkedIds.length, onSelectionChange]);
  const detectionsLabel = tracking && reidUpdate ? "Activity log" : "Detections";
  const panelName = tracking ? (camerasTab ? "Cameras & Tracking" : `Tracking & ${detectionsLabel}`) : camerasTab ? `Cameras & ${detectionsLabel}` : detectionsLabel;
  /* RE-ID Update: the panel is its own full-height column beside the page (its
     tabs line up with the title), with a collapse icon instead of a header button. */
  const split = reidUpdate && !inSync;
  const togglePanel = () => setPanelOpen((o) => !o);

  /* The top bar's alerts button: while the detections tab is open it lists them
     itself, so the button is off; its links open this page's list and drawer. */
  const listOpen = panelOpen && !inSync && panelTab === "detections";
  const setListOpen = useLiveDetectionsStore((s) => s.setListOpen);
  const setAlertsPage = useLiveDetectionsStore((s) => s.setPage);
  React.useEffect(() => {
    setListOpen(listOpen);
    return () => setListOpen(false);
  }, [listOpen, setListOpen]);
  React.useEffect(() => {
    setAlertsPage({
      href: detectionHref,
      showAllLabel: `Show all in ${detectionsLabel}`,
      onShowAll: () => { setPanelOpen(true); setPanelTab("detections"); },
    });
    return () => setAlertsPage(null);
  }, [detectionHref, detectionsLabel, setAlertsPage]);

  const trackingMap = (mapOnly: boolean) => (
    <TrackingPanel
      maps={maps}
      states={trackStates}
      shownMap={shownMap}
      heroCameraId={activeCameraId ?? ""}
      pinnedId={focusId}
      onPin={focusWeapon}
      onPickMap={(id) => { setManualMapId(id); setFocusId(null); setFocusPersonId(null); }}
      onExpand={() => { setMapSelectedIds(focusId ? [focusId] : []); setMapOpen(true); }}
      people={people}
      now={now.getTime()}
      pinnedPersonId={focusPersonId}
      onPinPerson={reidUpdate ? (id) => focusOnPerson(id, true) : undefined}
      mapOnly={mapOnly}
    />
  );

  const sidePanel = (
    <SidePanel
      cameras={filteredCameras}
      activeId={activeCameraId}
      onActivate={pickCamera}
      tab={panelTab}
      setTab={setPanelTab}
      showTracking={tracking}
      showCameras={camerasTab}
      panelName={panelName}
      trackCount={reidDetections ? reidDetections.people.length + reidDetections.unattended.length : trackStates.length}
      trackingPanel={
        /* RE-ID Update: the Tracking tab lists trainees and weapons; the map moves to the panel's foot. */
        reidDetections ? (
          <ReidTrackingLists reid={reidDetections} now={now.getTime()} pinnedPersonId={focusPersonId} />
        ) : (
          trackingMap(false)
        )
      }
      footer={reidDetections && mapShown ? trackingMap(true) : undefined}
      detectionCount={detections.length}
      detectionsLabel={detectionsLabel}
      slideIn={split}
      detectionsPanel={
        <DetectionsPanel
          detections={detections}
          now={now.getTime()}
          onOpen={openDetection}
          onLocate={pickCamera}
          searchable={!!reidDetections}
        />
      }
      checkedIds={checkedIds}
      onToggleCheck={toggleCheck}
      pbFor={pbFor}
      setPb={setPb}
      now={now}
      badgesFor={badgesFor}
    />
  );

  return (
    <div
      data-slot="reid-live-monitoring-page"
      className={cn(
        split ? cn("grid grid-cols-1 gap-4 lg:h-full", panelOpen && "lg:grid-cols-[minmax(0,1fr)_340px]") : "flex flex-col gap-4 lg:h-full",
        checkedIds.length > 0 && (inSync ? "pb-44" : "pb-24")
      )}
    >
      <div data-slot="reid-live-monitoring-page-main" className={split ? "flex min-h-0 min-w-0 flex-col gap-4 lg:h-full" : "contents"}>
      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>{inSync ? "Synchronised Playback" : "Live Monitoring"}</PageHeader.Title>
        </PageHeader.Content>
        <PageHeader.Actions>
          {inSync ? (
            /* Leaves synchronised playback; the picked cameras stay picked. */
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setSyncMode(false)}>
              <ArrowLeft className="size-3.5" />
              Go Back
            </Button>
          ) : split ? (
            <>
            {/* Shows or hides the Re-ID map under the panel's tabs (opening the panel if it's closed). */}
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => {
                if (!panelOpen) { setPanelOpen(true); setMapShown(true); }
                else setMapShown((v) => !v);
              }}
              aria-pressed={panelOpen && mapShown}
              aria-label={`${panelOpen && mapShown ? "Hide" : "Show"} the Re-ID map`}
              title={`${panelOpen && mapShown ? "Hide" : "Show"} the Re-ID map`}
              className={cn(
                "text-muted-foreground hover:text-foreground",
                panelOpen && mapShown && "border-primary/50 bg-primary/10 text-primary-ink hover:bg-primary/15 hover:text-primary-ink"
              )}
            >
              <MapIcon className="size-4" />
            </Button>
            {/* One icon on the title row, in line with the wall's right edge:
                collapses the panel, or brings it back in from the right. */}
            <Button
              variant="outline"
              size="icon-sm"
              onClick={togglePanel}
              aria-expanded={panelOpen}
              aria-label={`${panelOpen ? "Hide" : "Show"} the ${panelName} panel`}
              title={`${panelOpen ? "Hide" : "Show"} the ${panelName} panel`}
              className="relative text-muted-foreground hover:text-foreground"
            >
              {panelOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
              {!panelOpen && trackStates.length > 0 && (
                <span aria-hidden className="absolute -right-1 -top-1 size-2 rounded-full bg-severity-critical" />
              )}
            </Button>
            </>
          ) : (
          /* Opens the Cameras & Tracking panel on the right; the wall reflows around it. */
          <Button
            variant="outline"
            size="sm"
            onClick={togglePanel}
            aria-pressed={panelOpen}
            aria-expanded={panelOpen}
            title={`${panelOpen ? "Hide" : "Show"} the ${panelName} panel`}
            className={cn("gap-1.5", panelOpen && "border-primary/50 bg-primary/10 text-primary-ink hover:bg-primary/15 hover:text-primary-ink")}
          >
            {panelOpen ? <PanelRightClose className="size-3.5" /> : <PanelRightOpen className="size-3.5" />}
            {panelName}
            {trackStates.length > 0 && (
              <span className="rounded-full bg-severity-critical/15 px-1.5 text-3xs font-bold text-severity-critical">{trackStates.length}</span>
            )}
          </Button>
          )}
        </PageHeader.Actions>
      </PageHeader>

      {/* Filter bar — sites · areas · grid view · search. Stays in synchronised
          playback too (the grid view is locked there); the summary steps aside. */}
      <div data-slot="reid-live-monitoring-page-filters" className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
        <MultiSiteSelector
          sites={sites.map((s) => ({ id: s.id, name: s.name }))}
          selected={siteFilter}
          /* Changing sites changes which areas exist, so the area pick starts over. */
          onChange={(ids) => { setSiteFilter(ids); setAreaFilter([]); setPage(1); }}
        />
        <MultiSiteSelector
          noun="area"
          sites={areaOptions}
          selected={areaFilter}
          onChange={(ids) => { setAreaFilter(ids); setPage(1); }}
        />
        <Select value={grid} onValueChange={(v) => { setGrid(v as GridOption); setPage(1); }} disabled={inSync}>
          <SelectTrigger className="h-9 w-48 text-base" aria-label="Grid view">
            <span className="flex items-center gap-2">
              <LayoutGrid className="size-3.5 text-muted-foreground" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            {GRID_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={`Search ${filteredCameras.length} cameras…`}
            className="h-9 w-full border-0 bg-transparent pl-9 text-base focus-visible:ring-0" />
        </div>
        {checkedIds.length > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-xs font-semibold text-primary-ink">
            <CheckSquare className="size-3" />
            {checkedIds.length} selected
          </span>
        )}
      </div>

      {!inSync && pageCount > 1 && (
      /* The pager, when a fixed grid can't fit every camera. (No summary line — the filters above say what's shown.) */
      <div data-slot="reid-live-monitoring-page-summary" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-xs">
            Cameras {shownFrom}–{shownTo} of {wallCameras.length}
          </span>
          <Button variant="ghost" size="icon-sm" onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1} aria-label="Previous page"
            className="flex size-7 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary/30 hover:text-foreground disabled:opacity-40">
            <ChevronLeft className="size-3.5" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => setPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage === pageCount} aria-label="Next page"
            className="flex size-7 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary/30 hover:text-foreground disabled:opacity-40">
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
      )}

      <div data-slot="reid-live-monitoring-page-content" className={cn("grid min-h-0 flex-1 grid-cols-1 gap-4", panelOpen && !inSync && !split && "lg:grid-cols-[minmax(0,1fr)_340px]")}>
        <div data-slot="reid-live-monitoring-page-wall" className="min-w-0 rounded-xl border border-border bg-card p-3">
          {inSync ? (
            <SyncGrid
              cameras={checkedCameras}
              pb={syncPb}
              onPb={(next) => setSyncPb((c) => ({ ...c, ...next }))}
              now={now}
              onToggleCheck={toggleCheck}
            />
          ) : (
            <CameraWall
              cameras={wallCameras}
              grid={grid}
              page={currentPage}
              activeId={activeCameraId}
              onActivate={pickCamera}
              checkedIds={checkedIds}
              onToggleCheck={toggleCheck}
              pbFor={pbFor}
              setPb={setPb}
              now={now}
              badgesFor={badgesFor}
            />
          )}
        </div>

        {panelOpen && !inSync && !split && sidePanel}
      </div>
      </div>

      {panelOpen && split && sidePanel}

      {/* The same enlarged map as the dashboard's Re-ID Map card. */}
      <ReidMapModal
        open={mapOpen && !!shownMap}
        onOpenChange={setMapOpen}
        map={shownMap ?? null}
        maps={maps}
        states={trackStates}
        now={now.getTime() / 1000}
        selectedIds={mapSelectedIds}
        onSelectedIdsChange={setMapSelectedIds}
        onWatch={(ids) => {
          // Already on Live Monitoring: follow the (first) weapon — its camera is outlined on the wall.
          if (ids[0]) {
            setFocusPersonId(null);
            setFocusId(ids[0]);
            setManualMapId(null);
          }
          setMapOpen(false);
        }}
        people={reidUpdate ? people : undefined}
        onWatchPerson={(id) => { setMapOpen(false); focusOnPerson(id, false); }}
      />

      {inSync ? (
        <SyncPlaybackBar
          count={checkedCameras.length}
          pb={syncPb}
          onChange={(next) => setSyncPb((c) => ({ ...c, ...next }))}
          now={now}
        />
      ) : (
        <SelectionBar
          count={checkedIds.length}
          onClear={() => { setCheckedIds([]); setSyncMode(false); }}
          onOpenPlayback={() => setSyncMode(true)}
        />
      )}
    </div>
  );
}
