import * as React from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, LocateFixed, Radar, X } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@accel/ui/components/ui/collapsible";
import type { ReidPerson, Trainee, UnattendedWeapon, WeaponAssociation } from "./reidPeople";
import { activityLine, fmtSec } from "./personActivity";
import { useAnalysisStatusShown } from "@/stores/useAnalysisRunStore";
import { useDeployStatusShown } from "@/stores/useDeployRunStore";
import { createPortal } from "react-dom";
import { DETECTION_CARDS_ATTR } from "../cameraPlayer";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { cn } from "@accel/ui/lib/utils";
import type { Severity } from "@/types/detection";
import { agoLabel, plainSummary, type LiveDetection } from "./liveDetections";
import { Button } from "@accel/ui/components/ui/button";
import { ItemButton } from "@accel/ui/components/ui/item";
import { FilterDropdown } from "@accel/ui/components/shared/FilterDropdown";

/* Live detections on the camera wall — the side panel's Detections tab and the
   card stack in the bottom corner. Both open the event in the Detection Feed. */

const SEVERITY_LABEL: Record<Severity, string> = { critical: "Critical", medium: "Medium", low: "Low" };

const SEVERITY_EDGE: Record<Severity, string> = {
  critical: "before:bg-severity-critical",
  medium: "before:bg-severity-medium",
  low: "before:bg-severity-low",
};

function whereLabel(d: LiveDetection) {
  return `${d.event.camera} · ${d.event.areaDisplay} · ${d.event.siteDisplay}`;
}

/* ── Side panel tab ──────────────────────────────────────────────────── */

/** The Re-ID sections of the Detections tab — only when tracking is on. */
export interface ReidDetections {
  people: ReidPerson[];
  associations: WeaponAssociation[];
  unattended: UnattendedWeapon[];
  /** Each opens the Tracking tab with that item picked out on the list and the map. */
  onShowPerson: (personId: string) => void;
  onShowWeapon: (trackId: string) => void;
  onShowUnattended: (u: UnattendedWeapon) => void;
}

const PEOPLE_PREVIEW = 4;


/** A collapsible section of the tab: label · count, and its status summary on the right. */
export function DetSection({ slot, label, count, aside, defaultOpen = true, open: openProp, onOpenChange, children }: {
  slot: string;
  label: string;
  /** Shown after the label; leave out for a section that isn't a list. */
  count?: number;
  aside?: React.ReactNode;
  defaultOpen?: boolean;
  /** Pass to control it from outside — e.g. to open it when one of its rows is picked elsewhere. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  return (
    <Collapsible data-slot={slot} open={open} onOpenChange={setOpen} className="space-y-2">
      <div className="flex items-center gap-2">
        <CollapsibleTrigger asChild>
          <ItemButton variant="plain"
            type="button"
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded text-left text-2xs font-semibold uppercase tracking-widest text-muted-foreground hover:text-foreground"
          >
            <span className="truncate">{label}{count !== undefined && ` · ${count}`}</span>
            <ChevronDown className={cn("size-3.5 shrink-0 transition-transform duration-[var(--duration-fast)]", !open && "-rotate-90")} />
          </ItemButton>
        </CollapsibleTrigger>
        {aside && <span className="shrink-0 text-2xs text-muted-foreground">{aside}</span>}
      </div>
      <CollapsibleContent className="space-y-1.5">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** Cameras shown before the older ones fold into "+N earlier". */
const PATH_LIMIT = 4;

/* Cards in the Re-ID sections follow the enlarged Re-ID map's weapon cards:
   id + status badge, who / what, then where it has been → where it's heading.
   Clicking a card shows that item in the Tracking tab. */
const CARD = "text-inherit flex w-full flex-col items-stretch gap-0 rounded-lg border border-border bg-background px-2.5 py-2 text-left transition-colors hover:border-primary/40";

/** The camera path as one line — oldest first, the current camera in bold, then where it's heading. */
function CameraPath({ cameras, current, next, note }: {
  cameras: string[];
  /** The camera it's in now; null when it's between cameras. */
  current: string | null;
  next?: string | null;
  /** A short fact after the path, e.g. "5 s in view". */
  note?: string;
}) {
  const hidden = cameras.length > PATH_LIMIT ? cameras.length - PATH_LIMIT : 0;
  const shown = cameras.slice(hidden);
  return (
    <span data-slot="camera-path" className="flex min-w-0 flex-wrap items-center gap-x-1 text-2xs text-muted-foreground">
      {hidden > 0 && <span className="shrink-0">+{hidden} earlier ·</span>}
      {shown.map((c, i) => (
        <React.Fragment key={`${c}-${i}`}>
          {i > 0 && <ArrowRight className="size-3 shrink-0" aria-hidden />}
          <span className={cn("shrink-0", c === current && i === shown.length - 1 && "font-semibold text-foreground")}>{c}</span>
        </React.Fragment>
      ))}
      {next && (
        <>
          <ArrowRight className="size-3 shrink-0" aria-label="heading to" />
          <span className="shrink-0">{next}</span>
        </>
      )}
      {note && <span className="shrink-0">· {note}</span>}
    </span>
  );
}

/* Each trainee keeps one colour everywhere. The palette has eight categorical
   hues; trainees 9–16 reuse them with a dashed border instead of a solid one. */
const TRAINEE_TONES = [
  "border-chart-2/60 bg-chart-2/15",
  "border-chart-5/60 bg-chart-5/15",
  "border-violet/60 bg-violet/15",
  "border-chart-3/60 bg-chart-3/15",
  "border-severity-high/60 bg-severity-high/15",
  "border-chart-4/60 bg-chart-4/15",
  "border-success/60 bg-success/15",
  "border-info/60 bg-info/15",
];

/** "Trainee 01" on that trainee's colour. */
export function TraineeTag({ trainee, size = "md" }: { trainee: Trainee; size?: "sm" | "md" }) {
  const tone = TRAINEE_TONES[(trainee.no - 1) % TRAINEE_TONES.length];
  const dashed = Math.floor((trainee.no - 1) / TRAINEE_TONES.length) % 2 === 1;
  return (
    <span
      data-slot="trainee-tag"
      className={cn(
        "inline-flex shrink-0 items-center rounded-md border font-semibold text-foreground",
        size === "md" ? "px-2 py-0.5 text-sm" : "px-1.5 py-px text-xs",
        dashed && "border-dashed",
        tone
      )}
    >
      {trainee.label}
    </span>
  );
}


function PersonRow({ p, now, onShow }: { p: ReidPerson; now: number; onShow: () => void }) {
  const line = activityLine(p, now);
  return (
    <ItemButton variant="plain" type="button" data-slot="person-row" onClick={onShow} aria-label={`Show ${p.trainee.label} in Tracking`} className={CARD}>
      <span className="flex flex-wrap items-center gap-1.5">
        <TraineeTag trainee={p.trainee} size="sm" />
        {p.status === "locked"
          ? <StatusBadge tone="success">Locked</StatusBadge>
          : <StatusBadge tone="warning">Searching</StatusBadge>}
        {p.weaponTrackId && <span className="ml-auto shrink-0 font-mono text-2xs font-semibold text-muted-foreground">{p.weaponTrackId}</span>}
      </span>
      <span className="mt-0.5 block truncate text-xs text-foreground" title={line.sentence}>{line.sentence} · {line.when}</span>
      <CameraPath cameras={p.cameras} current={p.cameraId} />
    </ItemButton>
  );
}

function AssociationRow({ a, onShow }: { a: WeaponAssociation; onShow: () => void }) {
  return (
    <ItemButton variant="plain" type="button" data-slot="association-row" onClick={onShow} aria-label={`Show ${a.trackId} in Tracking`} className={CARD}>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-sm font-semibold text-foreground">{a.trackId}</span>
        {a.inView
          ? <StatusBadge tone="warning">In view</StatusBadge>
          : <StatusBadge tone="neutral">Out of view</StatusBadge>}
        <span className="ml-auto shrink-0 font-mono text-2xs text-muted-foreground">{a.confidence}% match</span>
      </span>
      <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-foreground">
        <span className="truncate">{a.weapon ?? "Unregistered"} · held by</span>
        <TraineeTag trainee={a.trainee} size="sm" />
      </span>
      <CameraPath
        cameras={a.cameras}
        current={a.inView ? a.at : null}
        next={a.to}
        note={a.inView ? `${fmtSec(a.sinceSec)} in view` : `left ${fmtSec(a.sinceSec)} ago`}
      />
    </ItemButton>
  );
}

function UnattendedRow({ u, now, onShow }: { u: UnattendedWeapon; now: number; onShow: () => void }) {
  const reach = u.status === "within-reach";
  return (
    <ItemButton variant="plain" type="button" data-slot="unattended-row" onClick={onShow} aria-label={`Show ${u.id} in Tracking`} className={CARD}>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-sm font-semibold text-foreground">{u.id}</span>
        <StatusBadge tone={reach ? "critical" : "high"}>{reach ? "Within reach" : "Unattended"}</StatusBadge>
      </span>
      <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-foreground">
        {u.lastCarrier ? (
          <>
            <span className="truncate">{u.weapon ?? "Unregistered"} · last carried by</span>
            <TraineeTag trainee={u.lastCarrier} size="sm" />
          </>
        ) : (
          <span className="truncate">{u.weapon ?? "Unregistered"} · carrier unidentified</span>
        )}
      </span>
      <CameraPath cameras={u.lastKnown} current={u.cameraId} note={`${fmtSec(Math.max(0, (now - u.detectedAt) / 1000))} on floor`} />
    </ItemButton>
  );
}

/** The Detections tab's sections, for its "Show" filter. */
type DetKind = "people" | "associations" | "unattended" | "detections";
const DET_KIND_OPTIONS: { value: DetKind; label: string }[] = [
  { value: "people", label: "People" },
  { value: "associations", label: "Weapon association" },
  { value: "unattended", label: "Weapon unattended" },
  { value: "detections", label: "Live detections" },
];

export function DetectionsPanel({ detections, now, onOpen, onLocate, reid }: {
  detections: LiveDetection[];
  now: number;
  /** Opens the event's details drawer in the Detection Feed. */
  onOpen: (d: LiveDetection) => void;
  /** Outlines the camera that raised it on the wall. */
  onLocate: (cameraId: string) => void;
  /** People, weapon links and unattended weapons — given while Re-ID tracking is on. */
  reid?: ReidDetections;
}) {
  const critical = detections.filter((d) => d.event.severity === "critical").length;
  const [allPeople, setAllPeople] = React.useState(false);
  const people = reid?.people ?? [];
  const shownPeople = allPeople ? people : people.slice(0, PEOPLE_PREVIEW);
  const searching = people.filter((p) => p.status === "searching").length;
  const withinReach = reid?.unattended.filter((u) => u.status === "within-reach").length ?? 0;
  /* Which sections to show — none picked means all of them. */
  const [shownKinds, setShownKinds] = React.useState<string[]>([]);
  const show = (kind: DetKind) => !reid || shownKinds.length === 0 || shownKinds.includes(kind);

  return (
    <>
    {reid && (
      <div data-slot="detections-panel-filter" className="flex-shrink-0 border-b border-border px-3 py-3">
        <FilterDropdown
          label="Show all"
          options={DET_KIND_OPTIONS}
          selected={shownKinds}
          onChange={setShownKinds}
          className="py-1.5 text-sm"
        />
      </div>
    )}
    <div data-slot="detections-panel-list" className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
      {reid && (
        <>
          {show("people") && (
          <DetSection
            slot="detections-people"
            label="People"
            count={people.length}
            aside={
              <>
                <strong className="text-success">{people.filter((p) => p.status === "locked").length}</strong> locked
                {searching > 0 && <> · <strong className="text-warning">{searching}</strong> searching</>}
              </>
            }
          >
            {people.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nobody is being tracked right now.</p>
            ) : (
              <>
                {shownPeople.map((p) => (
                  <PersonRow key={p.id} p={p} now={now} onShow={() => reid.onShowPerson(p.id)} />
                ))}
                {people.length > PEOPLE_PREVIEW && (
                  <Button variant="link" size="xs" type="button" onClick={() => setAllPeople((v) => !v)} className="h-auto px-0 text-primary-ink">
                    {allPeople ? "Show fewer" : `Show all ${people.length} people`}
                  </Button>
                )}
              </>
            )}
          </DetSection>
          )}

          {show("associations") && (
          <DetSection
            slot="detections-associations"
            label="Weapon association"
            count={reid.associations.length}
            aside={<><strong className="text-warning">{reid.associations.filter((a) => a.inView).length}</strong> in view</>}
          >
            {reid.associations.length === 0 ? (
              <p className="text-xs text-muted-foreground">No weapon is tied to a person right now.</p>
            ) : (
              reid.associations.map((a) => <AssociationRow key={a.trackId} a={a} onShow={() => reid.onShowWeapon(a.trackId)} />)
            )}
          </DetSection>
          )}

          {show("unattended") && (
          <DetSection
            slot="detections-unattended"
            label="Weapon unattended"
            count={reid.unattended.length}
            aside={
              withinReach > 0
                ? <><strong className="text-severity-critical">{withinReach}</strong> within reach</>
                : reid.unattended.length > 0 && <><strong className="text-severity-high">{reid.unattended.length}</strong> on floor</>
            }
          >
            {reid.unattended.length === 0 ? (
              <p className="text-xs text-muted-foreground">No weapon is lying unattended.</p>
            ) : (
              reid.unattended.map((u) => <UnattendedRow key={u.id} u={u} now={now} onShow={() => reid.onShowUnattended(u)} />)
            )}
          </DetSection>
          )}
        </>
      )}

      {show("detections") && (
      <DetSection
        slot="detections-events"
        label="Live detections"
        count={detections.length}
        aside={critical > 0 && <><strong className="text-severity-critical">{critical}</strong> critical</>}
      >
        {detections.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <Radar className="size-5" />
            <p className="text-sm">No detections yet.</p>
            <p className="text-2xs">They appear here as soon as a camera raises one.</p>
          </div>
        ) : (
          detections.map((d) => (
            <div
              key={d.id}
              className={cn(
                "group/det relative overflow-hidden rounded-lg border border-border bg-background transition-colors hover:border-primary/40",
                "before:absolute before:inset-y-0 before:left-0 before:w-1",
                SEVERITY_EDGE[d.event.severity]
              )}
            >
              <ItemButton variant="plain"
                type="button"
                onClick={() => onOpen(d)}
                aria-label={`Open ${d.event.typeLabel} on ${d.event.camera} in the Detection Feed`}
                className="block items-stretch gap-0 text-inherit block w-full py-2.5 pl-3.5 pr-9 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-2">
                  <StatusBadge tone={d.event.severity} dot={false}>{SEVERITY_LABEL[d.event.severity]}</StatusBadge>
                  <span className="ml-auto shrink-0 font-mono text-2xs text-muted-foreground">{agoLabel(d.at, now)}</span>
                </span>
                <span className="mt-1.5 block truncate text-sm font-semibold text-foreground">{d.event.typeLabel}</span>
                <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{plainSummary(d.event.summary)}</span>
                <span className="mt-1.5 flex items-center gap-1 text-2xs text-muted-foreground">
                  <span className="truncate font-mono">{whereLabel(d)}</span>
                  <ArrowUpRight className="ml-auto size-3 shrink-0 opacity-0 transition-opacity group-hover/det:opacity-100" />
                </span>
              </ItemButton>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon-xs"
                    type="button"
                    aria-label={`Show ${d.event.camera} on the wall`}
                    onClick={() => onLocate(d.event.camera)}
                    className="border-0 absolute bottom-2 right-2 flex size-6 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover/det:opacity-100"
                  >
                    <LocateFixed className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Show {d.event.camera} on the wall</TooltipContent>
              </Tooltip>
            </div>
          ))
        )}
      </DetSection>
      )}
    </div>
    </>
  );
}

/* ── Corner card stack ───────────────────────────────────────────────── */

const VISIBLE_CARDS = 3;

/**
 * New detections stack in the bottom-right corner, newest nearest the edge.
 * `lift` raises the stack clear of the selection / playback bar when one is up.
 */
export function DetectionCardStack({ cards, now, lift, onOpen, onDismiss, onClearAll, onShowAll }: {
  cards: LiveDetection[];
  now: number;
  lift: "none" | "selection" | "playback";
  onOpen: (d: LiveDetection) => void;
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  /** Opens the Detections tab, for the cards that don't fit in the stack. */
  onShowAll: () => void;
}) {
  // The Run Analysis and Deploying cards share the corner; stack above them while they show.
  const jobCards = Number(useAnalysisStatusShown()) + Number(useDeployStatusShown());
  if (cards.length === 0) return null;
  const visible = cards.slice(0, VISIBLE_CARDS);
  const hidden = cards.length - visible.length;

  /* Portalled to <body> so the stack also shows over the expanded camera view.
     A modal turns pointer events off for everything outside it; the inline
     style turns them back on here, and DETECTION_CARDS_ATTR lets the modal
     tell a click on a card from a click-away that should close it. */
  return createPortal(
    <div data-slot="detection-card-stack"
      aria-live="polite"
      aria-label="New detections"
      {...{ [DETECTION_CARDS_ATTR]: "" }}
      style={{ pointerEvents: "auto" }}
      className={cn(
        "fixed right-6 z-[var(--z-toast)] flex w-[340px] max-w-[calc(100vw-3rem)] flex-col-reverse gap-2 transition-[bottom] duration-[var(--duration-normal)] ease-standard",
        jobCards === 2
          ? lift === "playback" ? "bottom-108" : lift === "selection" ? "bottom-88" : "bottom-60"
          : jobCards === 1
          ? lift === "playback" ? "bottom-80" : lift === "selection" ? "bottom-60" : "bottom-32"
          : lift === "playback" ? "bottom-48" : lift === "selection" ? "bottom-28" : "bottom-6"
      )}
    >
      {visible.map((d) => (
        <div
          key={d.id}
          role="status"
          className={cn(
            "relative w-full overflow-hidden rounded-xl border border-border bg-card shadow-floating transition-colors hover:border-primary/40",
            "before:absolute before:inset-y-0 before:left-0 before:w-1",
            SEVERITY_EDGE[d.event.severity],
            "animate-in fade-in-0 slide-in-from-bottom-2 duration-[var(--duration-normal)]"
          )}
        >
          <ItemButton variant="plain"
            type="button"
            onClick={() => onOpen(d)}
            aria-label={`Open ${d.event.typeLabel} on ${d.event.camera} in the Detection Feed`}
            className="block items-stretch gap-0 text-inherit block w-full py-3 pl-4 pr-10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-center gap-2">
              <StatusBadge tone={d.event.severity} dot={false}>{SEVERITY_LABEL[d.event.severity]}</StatusBadge>
              <span className="min-w-0 truncate text-sm font-semibold text-foreground">{d.event.typeLabel}</span>
            </span>
            <span className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{plainSummary(d.event.summary)}</span>
            <span className="mt-1.5 flex items-center justify-between gap-2 text-2xs text-muted-foreground">
              <span className="truncate font-mono">{whereLabel(d)}</span>
              <span className="shrink-0 font-mono">{agoLabel(d.at, now)}</span>
            </span>
          </ItemButton>
          <Button variant="ghost" size="icon-xs"
            type="button"
            aria-label={`Dismiss ${d.event.typeLabel} notification`}
            onClick={() => onDismiss(d.id)}
            className="border-0 absolute right-2 top-2 flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      ))}

      <div className="flex items-center justify-end gap-2">
        {hidden > 0 && (
          <Button variant="ghost"
            type="button"
            onClick={onShowAll}
            className="h-auto rounded-full border border-border bg-card px-2.5 py-1 text-2xs font-semibold text-foreground shadow-raised hover:border-primary/40"
          >
            +{hidden} more
          </Button>
        )}
        {cards.length > 1 && (
          <Button variant="ghost"
            type="button"
            onClick={onClearAll}
            className="h-auto rounded-full border border-border bg-card px-2.5 py-1 text-2xs font-semibold text-muted-foreground shadow-raised hover:text-foreground"
          >
            Clear all
          </Button>
        )}
      </div>
    </div>,
    document.body
  );
}
