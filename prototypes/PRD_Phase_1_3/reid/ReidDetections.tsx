import * as React from "react";
import { ArrowUpRight, ChevronDown, ChevronRight, Crosshair, Link2, LocateFixed, Radar, X } from "lucide-react";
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
  count: number;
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
            <span className="truncate">{label} · {count}</span>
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
const CHAIN_LIMIT = 4;

/** A person's camera continuity as wrapping chips, oldest first; a long chain folds its oldest cameras. */
function CameraChain({ cameras, current, next, here = "primary" }: {
  cameras: string[];
  /** The camera lit at the end of the chain; null lights none (e.g. a weapon between cameras). */
  current: string | null;
  /** Where it's heading — drawn faint and dashed after the chain. */
  next?: string | null;
  /** The lit chip's colour: primary for where someone is now, critical for where a weapon lies. */
  here?: "primary" | "critical";
}) {
  const [expanded, setExpanded] = React.useState(false);
  const folded = !expanded && cameras.length > CHAIN_LIMIT;
  const hidden = folded ? cameras.length - (CHAIN_LIMIT - 1) : 0;
  const shown = folded ? cameras.slice(hidden) : cameras;
  const chip = "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-2xs";
  return (
    <div data-slot="camera-chain" className="flex flex-wrap items-center gap-1">
      {folded && (
        <>
          <ItemButton variant="plain"
            type="button"
            onClick={() => setExpanded(true)}
            aria-label={`Show ${hidden} earlier cameras`}
            className={cn(chip, "pointer-events-auto relative w-auto border-dashed border-border text-muted-foreground hover:border-primary/40 hover:text-foreground")}
          >
            +{hidden} earlier
          </ItemButton>
          <ChevronRight className="size-3 shrink-0 text-muted-foreground/60" aria-hidden />
        </>
      )}
      {shown.map((c, i) => {
        const now = c === current && i === shown.length - 1;
        return (
          <React.Fragment key={`${c}-${i}`}>
            {i > 0 && <ChevronRight className="size-3 shrink-0 text-muted-foreground/60" aria-hidden />}
            <span
              className={cn(
                chip,
                !now ? "border-border bg-card text-foreground"
                  : here === "critical" ? "border-severity-critical/40 bg-severity-critical/10 font-semibold text-severity-critical"
                    : "border-primary/40 bg-primary/10 font-semibold text-primary-ink"
              )}
            >
              {now && <span className={cn("size-1.5 animate-pulse rounded-full", here === "critical" ? "bg-severity-critical" : "bg-primary")} aria-hidden />}
              {c}
            </span>
          </React.Fragment>
        );
      })}
      {next && (
        <>
          <ChevronRight className="size-3 shrink-0 text-muted-foreground/60" aria-hidden />
          <span className={cn(chip, "border-dashed border-border text-muted-foreground")}>
            <span className="font-sans text-3xs uppercase tracking-wider">Next</span>
            {next}
          </span>
        </>
      )}
      {expanded && cameras.length > CHAIN_LIMIT && (
        <Button variant="link" size="xs" type="button" onClick={() => setExpanded(false)} className="pointer-events-auto relative h-auto px-1 text-2xs text-primary-ink">
          Fold
        </Button>
      )}
    </div>
  );
}

/**
 * A card that opens its item in the Tracking tab. The whole card is one button
 * laid underneath the content, so controls inside (the camera fold) still work.
 */
function ClickCard({ slot, label, edge, className, onClick, children }: {
  slot: string;
  /** The status colour of the stripe down the left edge, as on the Live detections cards. */
  edge: string;
  /** Read by screen readers — what clicking the card does. */
  label: string;
  className?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      data-slot={slot}
      className={cn(
        ROW, "group/card relative overflow-hidden pl-3.5 transition-colors hover:border-primary/40",
        "before:absolute before:inset-y-0 before:left-0 before:w-1",
        edge,
        className
      )}
    >
      <ItemButton variant="plain"
        type="button"
        onClick={onClick}
        aria-label={label}
        className="absolute inset-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="pointer-events-none relative">{children}</div>
    </div>
  );
}

const ROW = "rounded-lg border border-border bg-background px-2.5 py-2";

/** The shaded block under a card that holds its camera chain, with a heading and an optional note on the right. */
function CameraBlock({ label, aside, children }: { label: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-slot="camera-block" className="mt-2 space-y-1.5 rounded-md bg-muted/40 px-2 py-1.5">
      <p className="flex items-center gap-1 text-3xs font-semibold uppercase tracking-widest text-muted-foreground">
        <Link2 className="size-3 shrink-0" />
        <span className="truncate">{label}</span>
        {aside && <span className="ml-auto shrink-0 font-mono text-2xs font-normal normal-case tracking-normal">{aside}</span>}
      </p>
      {children}
    </div>
  );
}

const linkedLabel = (cameras: string[], many: string, one: string) => {
  const n = new Set(cameras).size;
  return n > 1 ? `${many} ${n} cameras` : one;
};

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
  const Icon = line.icon;
  return (
    <ClickCard
      slot="person-row"
      label={`Show ${p.trainee.label} in Tracking`}
      edge={p.status === "locked" ? "before:bg-success" : "before:bg-warning"}
      onClick={onShow}
    >
      <div className="flex items-center gap-2">
        <TraineeTag trainee={p.trainee} />
        <span className="ml-auto" />
        {p.status === "locked"
          ? <StatusBadge tone="success">Locked</StatusBadge>
          : <StatusBadge tone="warning">Searching</StatusBadge>}
      </div>

      <div
        data-slot="person-row-status"
        className={cn(
          "mt-2 flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm",
          line.tone === "info" ? "border-info/30 bg-info/10" : line.tone === "warning" ? "border-warning/30 bg-warning/10" : "border-border bg-card"
        )}
      >
        <Icon className={cn("size-4 shrink-0", line.tone === "info" ? "text-info" : line.tone === "warning" ? "text-warning" : "text-muted-foreground")} />
        <span className="min-w-0 flex-1 truncate font-medium text-foreground" title={line.sentence}>{line.sentence}</span>
        <span className="shrink-0 font-mono text-2xs text-muted-foreground">{line.when}</span>
      </div>
      {p.weaponTrackId && (
        <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
          <Crosshair className="size-3.5 shrink-0 text-warning" />
          Carrying weapon <span className="font-mono font-semibold text-warning">{p.weaponTrackId}</span>
        </p>
      )}

      <CameraBlock label={linkedLabel(p.cameras, "Linked across", "Seen on 1 camera")}>
        <CameraChain cameras={p.cameras} current={p.cameraId} />
      </CameraBlock>
    </ClickCard>
  );
}

function AssociationRow({ a, onShow }: { a: WeaponAssociation; onShow: () => void }) {
  return (
    <ClickCard
      slot="association-row"
      label={`Show ${a.trackId} in Tracking`}
      edge={a.inView ? "before:bg-warning" : "before:bg-muted-foreground"}
      onClick={onShow}
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          <span className="font-mono">{a.trackId}</span>
          <span className="font-normal text-muted-foreground"> · {a.weapon ?? "Unregistered"}</span>
        </p>
        {a.inView
          ? <StatusBadge tone="warning">In view</StatusBadge>
          : <StatusBadge tone="neutral">Out of view</StatusBadge>}
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="shrink-0">Held by</span>
        <TraineeTag trainee={a.trainee} size="sm" />
        <span className="ml-auto shrink-0 font-mono text-2xs">{a.confidence}% match</span>
      </div>
      <CameraBlock
        label={linkedLabel(a.cameras, "Carried across", "Seen on 1 camera")}
        aside={a.inView ? `${fmtSec(a.sinceSec)} in view` : `left ${fmtSec(a.sinceSec)} ago`}
      >
        <CameraChain cameras={a.cameras} current={a.inView ? a.at : null} next={a.to} />
      </CameraBlock>
    </ClickCard>
  );
}

function UnattendedRow({ u, now, onShow }: { u: UnattendedWeapon; now: number; onShow: () => void }) {
  const reach = u.status === "within-reach";
  return (
    <ClickCard
      slot="unattended-row"
      label={`Show ${u.id} in Tracking`}
      edge={reach ? "before:bg-severity-critical" : "before:bg-severity-high"}
      onClick={onShow}
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          <span className="font-mono">{u.id}</span>
          <span className="font-normal text-muted-foreground"> · {u.weapon ?? "Unregistered"}</span>
        </p>
        <StatusBadge tone={reach ? "critical" : "high"}>{reach ? "Within reach" : "Unattended"}</StatusBadge>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="shrink-0">Last carried by</span>
        {u.lastCarrier ? <TraineeTag trainee={u.lastCarrier} size="sm" /> : <span className="truncate text-foreground">Unidentified</span>}
      </div>
      <CameraBlock
        label={linkedLabel(u.lastKnown, "Carried across", "Seen on 1 camera")}
        aside={`${fmtSec(Math.max(0, (now - u.detectedAt) / 1000))} on floor`}
      >
        <CameraChain cameras={u.lastKnown} current={u.cameraId} here="critical" />
      </CameraBlock>
    </ClickCard>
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
      <div data-slot="detections-panel-filter" className="flex-shrink-0 border-b border-border px-3 py-2.5">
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
