import * as React from "react";
import { ArrowUpRight, ChevronDown, LocateFixed, Radar, Search } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@accel/ui/components/ui/collapsible";
import type { ReidPerson, Trainee, UnattendedWeapon, WeaponAssociation } from "./reidPeople";
import { activityLine, fmtSec } from "./personActivity";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { cn } from "@accel/ui/lib/utils";
import type { Severity } from "@/types/detection";
import { agoLabel, plainSummary, type LiveDetection } from "./liveDetections";
import { Button } from "@accel/ui/components/ui/button";
import { ItemButton } from "@accel/ui/components/ui/item";
import { FilterDropdown } from "@accel/ui/components/shared/FilterDropdown";
import { Input } from "@accel/ui/components/ui/input";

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
export function DetSection({ slot, label, count, aside, defaultOpen = true, collapsible = true, open: openProp, onOpenChange, children }: {
  slot: string;
  label: string;
  /** Shown after the label; leave out for a section that isn't a list. */
  count?: number;
  aside?: React.ReactNode;
  defaultOpen?: boolean;
  /** False for a lone section: a plain heading, no chevron, always open. */
  collapsible?: boolean;
  /** Pass to control it from outside — e.g. to open it when one of its rows is picked elsewhere. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = !collapsible || (openProp ?? openState);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  return (
    <Collapsible data-slot={slot} open={open} onOpenChange={setOpen} className="space-y-2">
      <div className="flex items-center gap-2">
        {collapsible ? (
        <CollapsibleTrigger asChild>
          <ItemButton variant="plain"
            type="button"
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded text-left text-2xs font-semibold uppercase tracking-widest text-muted-foreground hover:text-foreground"
          >
            <span className="truncate">{label}{count !== undefined && ` · ${count}`}</span>
            <ChevronDown className={cn("size-3.5 shrink-0 transition-transform duration-[var(--duration-fast)]", !open && "-rotate-90")} />
          </ItemButton>
        </CollapsibleTrigger>
        ) : (
          <span className="min-w-0 flex-1 truncate text-2xs font-semibold uppercase tracking-widest text-muted-foreground">
            {label}{count !== undefined && ` · ${count}`}
          </span>
        )}
        {aside && <span className="shrink-0 text-2xs text-muted-foreground">{aside}</span>}
      </div>
      <CollapsibleContent className="space-y-1.5">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/* Cards in the Re-ID sections follow the enlarged Re-ID map's weapon cards:
   id + status badge, who / what, then how long (no camera names here).
   Clicking a card shows that item in the Tracking tab. */
const CARD = "text-inherit flex w-full flex-col items-stretch gap-0 rounded-lg border border-border bg-background px-2.5 py-2 text-left transition-colors hover:border-primary/40";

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


/** A trainee and the weapon they hold, together on one card. */
function PersonRow({ p, weapon, now, pinned = false, onShow }: { p: ReidPerson; weapon?: WeaponAssociation; now: number; pinned?: boolean; onShow: () => void }) {
  const line = activityLine(p, now);
  return (
    <ItemButton variant="plain" type="button" data-slot="person-row" onClick={onShow} aria-pressed={pinned} aria-label={`Follow ${p.trainee.label} on the map`} className={cn(CARD, pinned && "border-primary/60 bg-primary/5")}>
      <span className="flex flex-wrap items-center gap-1.5">
        <TraineeTag trainee={p.trainee} size="sm" />
        {p.status === "locked"
          ? <StatusBadge tone="success">Locked</StatusBadge>
          : <StatusBadge tone="warning">Searching</StatusBadge>}
        {p.weaponTrackId && <span className="ml-auto shrink-0 font-mono text-2xs font-semibold text-muted-foreground">{p.weaponTrackId}</span>}
      </span>
      {/* Activity log cards leave out camera names; the Tracking tab has them. */}
      {weapon && (
        <span data-slot="person-row-weapon" className="mt-1 block truncate text-xs text-foreground">
          {weapon.weapon ?? "Unregistered weapon"}
          <span className="text-muted-foreground">
            {" · "}
            {weapon.inView
              ? weapon.sinceSec < 1 ? "just in view" : `in view ${fmtSec(weapon.sinceSec)}`
              : `out of view ${fmtSec(weapon.sinceSec)}`}
          </span>
        </span>
      )}
      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{line.short} · {line.when}</span>
    </ItemButton>
  );
}

function UnattendedRow({ u, now, onShow }: { u: UnattendedWeapon; now: number; onShow: () => void }) {
  const reach = u.status === "within-reach";
  return (
    <ItemButton variant="plain" type="button" data-slot="unattended-row" onClick={onShow} aria-label={`Show ${u.id}'s camera on the wall`} className={CARD}>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-sm font-semibold text-foreground">{u.id}</span>
        <StatusBadge tone={reach ? "critical" : "high"}>{reach ? "Within reach" : "Unattended"}</StatusBadge>
      </span>
      <span className="mt-0.5 block truncate text-xs text-foreground">{u.weapon ?? "Unregistered weapon"}</span>
      <span className="mt-0.5 block text-2xs text-muted-foreground">
        {fmtSec(Math.max(0, (now - u.detectedAt) / 1000))} on floor
      </span>
    </ItemButton>
  );
}

/** A search box and a filter on one row, above a tab's list. */
function ListTools({ slot, query, onQuery, placeholder, filter }: {
  slot: string;
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  filter: React.ReactNode;
}) {
  return (
    <div data-slot={slot} className="flex flex-shrink-0 items-center gap-2 border-b border-border px-3 py-3">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={(e) => onQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-8 pl-8 text-sm" />
      </div>
      <div className="w-32 flex-shrink-0">{filter}</div>
    </div>
  );
}

const matches = (q: string, ...parts: (string | null | undefined)[]) =>
  !q || parts.some((p) => p?.toLowerCase().includes(q));

/** The Tracking tab's sections, for its filter. */
type TrackKind = "people" | "weapons";
const TRACK_KIND_OPTIONS: { value: TrackKind; label: string }[] = [
  { value: "people", label: "People" },
  { value: "weapons", label: "Weapons" },
];

/** The RE-ID Update Tracking tab: trainees with the weapon they hold, and weapons left unattended. */
export function ReidTrackingLists({ reid, now, pinnedPersonId = null }: {
  reid: ReidDetections;
  now: number;
  pinnedPersonId?: string | null;
}) {
  const [query, setQuery] = React.useState("");
  const [kinds, setKinds] = React.useState<string[]>([]);
  const [allPeople, setAllPeople] = React.useState(false);
  const show = (k: TrackKind) => kinds.length === 0 || kinds.includes(k);
  const q = query.trim().toLowerCase();
  // Each person's card also shows the weapon they hold.
  const weaponOf = new Map(reid.associations.map((a) => [a.trackId, a]));
  const people = reid.people.filter((p) => {
    const w = p.weaponTrackId ? weaponOf.get(p.weaponTrackId) : undefined;
    return matches(q, p.trainee.label, p.weaponTrackId, w?.weapon);
  });
  const shownPeople = allPeople || q ? people : people.slice(0, PEOPLE_PREVIEW);
  const weapons = reid.unattended.filter((u) => matches(q, u.id, u.weapon ?? "Unregistered weapon"));
  const searching = people.filter((p) => p.status === "searching").length;
  const withinReach = weapons.filter((u) => u.status === "within-reach").length;

  return (
    <>
      <ListTools
        slot="tracking-lists-tools"
        query={query}
        onQuery={setQuery}
        placeholder="Search trainees or weapons"
        filter={<FilterDropdown label="Show all" options={TRACK_KIND_OPTIONS} selected={kinds} onChange={setKinds} className="py-1.5 text-sm" />}
      />
      <div data-slot="tracking-lists" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-3">
        {show("people") && (
          <DetSection
            slot="tracking-lists-people"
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
              <p className="text-xs text-muted-foreground">{q ? "No trainee matches your search." : "Nobody is being tracked right now."}</p>
            ) : (
              <>
                {shownPeople.map((p) => (
                  <PersonRow
                    key={p.id}
                    p={p}
                    weapon={p.weaponTrackId ? weaponOf.get(p.weaponTrackId) : undefined}
                    now={now}
                    pinned={p.id === pinnedPersonId}
                    onShow={() => reid.onShowPerson(p.id)}
                  />
                ))}
                {!q && people.length > PEOPLE_PREVIEW && (
                  <Button variant="link" size="xs" type="button" onClick={() => setAllPeople((v) => !v)} className="h-auto px-0 text-primary-ink">
                    {allPeople ? "Show fewer" : `Show all ${people.length} people`}
                  </Button>
                )}
              </>
            )}
          </DetSection>
        )}

        {show("weapons") && (
          <DetSection
            slot="tracking-lists-weapons"
            label="Weapons"
            count={weapons.length}
            aside={
              withinReach > 0
                ? <><strong className="text-severity-critical">{withinReach}</strong> within reach</>
                : weapons.length > 0 && <><strong className="text-severity-high">{weapons.length}</strong> on floor</>
            }
          >
            {weapons.length === 0 ? (
              <p className="text-xs text-muted-foreground">{q ? "No weapon matches your search." : "No weapon is lying unattended."}</p>
            ) : (
              weapons.map((u) => <UnattendedRow key={u.id} u={u} now={now} onShow={() => reid.onShowUnattended(u)} />)
            )}
          </DetSection>
        )}
      </div>
    </>
  );
}

const SEVERITY_OPTIONS: { value: Severity; label: string }[] = [
  { value: "critical", label: "Critical" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

export function DetectionsPanel({ detections: allDetections, now, onOpen, onLocate, searchable = false }: {
  detections: LiveDetection[];
  now: number;
  /** Opens the event's details drawer in the Detection Feed. */
  onOpen: (d: LiveDetection) => void;
  /** Outlines the camera that raised it on the wall. */
  onLocate: (cameraId: string) => void;
  /** Adds a search box and a severity filter above the list (the Activity log). */
  searchable?: boolean;
}) {
  const [query, setQuery] = React.useState("");
  const [severities, setSeverities] = React.useState<string[]>([]);
  const q = query.trim().toLowerCase();
  const detections = searchable
    ? allDetections.filter(
        (d) =>
          (severities.length === 0 || severities.includes(d.event.severity)) &&
          matches(q, d.event.id, d.event.typeLabel, plainSummary(d.event.summary), d.event.camera, d.event.areaDisplay, d.event.siteDisplay)
      )
    : allDetections;
  const critical = detections.filter((d) => d.event.severity === "critical").length;
  const filtered = detections.length !== allDetections.length;

  return (
    <>
    {searchable && (
      <ListTools
        slot="detections-panel-filter"
        query={query}
        onQuery={setQuery}
        placeholder="Search detections or event ID"
        filter={<FilterDropdown label="All severity" options={SEVERITY_OPTIONS} selected={severities} onChange={setSeverities} className="py-1.5 text-sm" />}
      />
    )}
    <div data-slot="detections-panel-list" className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
      <DetSection
        slot="detections-events"
        label="Live detections"
        collapsible={false}
        count={detections.length}
        aside={critical > 0 && <><strong className="text-severity-critical">{critical}</strong> critical</>}
      >
        {detections.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <Radar className="size-5" />
            <p className="text-sm">{filtered ? "No detections match." : "No detections yet."}</p>
            <p className="text-2xs">{filtered ? "Try another search or severity." : "They appear here as soon as a camera raises one."}</p>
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
                  {/* Same Event ID the Detection Feed lists. */}
                  <span className="min-w-0 truncate font-mono text-2xs text-muted-foreground">{d.event.id}</span>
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
    </div>
    </>
  );
}
