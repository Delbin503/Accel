import * as React from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowUpRight, Briefcase, Maximize2, MapPinned, Users, Video } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { KpiCard } from "@accel/ui/components/shared/KpiCard";
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from "@accel/ui/components/shared/Modal";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { cn } from "@accel/ui/lib/utils";
import { ASSIGNEES } from "@/mocks/incidentCases";
import { useIncidentCasesStore } from "@/stores/useIncidentCasesStore";
import { mapLabel, useReidMapsStore, type ReidMap } from "./reidMaps";
import { TrackMap } from "./ReidTracking";
import { TRAIL_SEC, allTrackStates, personCounts, trackWhere, type TrackState } from "./weaponTracks";

/* Re-ID map for the customizable dashboard — the same map Live Monitoring's
   Tracking tab draws, with how many people and weapons are inside it now.

   What it is for: spotting a weapon that shouldn't be there and acting on it.
   So unregistered weapons (no match on the weapon register) come first and are
   called out; any number of weapons can be selected to set them apart on the
   map; and the selection can be watched on the cameras or raised as a case.

   A map is one floor. The shaded shapes are what each camera sees of it —
   where two cameras overlap, the shapes overlap; they are not floors. */

const byConcern = (a: TrackState, b: TrackState) =>
  Number(!!a.track.weapon) - Number(!!b.track.weapon) || a.track.id.localeCompare(b.track.id);

/* Incident cases key sites by a short id ("astra", "fedex", "sembawang"). */
const siteKey = (siteName: string) => siteName.split(/\s+/)[0].toLowerCase();

export function ReidMapPanel() {
  const navigate = useNavigate();
  const maps = useReidMapsStore((s) => s.maps);
  const createCase = useIncidentCasesStore((s) => s.createCase);
  const [now, setNow] = React.useState(() => Date.now() / 1000);
  React.useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now() / 1000), 500);
    return () => window.clearInterval(tick);
  }, []);
  const states = React.useMemo(() => allTrackStates(maps, now), [maps, now]);

  const countOn = (id: string) => states.filter((s) => s.mapId === id).length;
  const busiest = [...maps].sort((a, b) => countOn(b.id) - countOn(a.id))[0];
  const [mapId, setMapId] = React.useState<string | null>(null);
  const map = maps.find((m) => m.id === mapId) ?? busiest ?? null;
  /* Any number of weapons can be selected; the map sets all of them apart. */
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [open, setOpen] = React.useState(false);

  const onMap: TrackState[] = map ? states.filter((s) => s.mapId === map.id).sort(byConcern) : [];
  const selected = onMap.filter((s) => selectedIds.includes(s.track.id));
  const unregistered = onMap.filter((s) => !s.track.weapon).length;
  const persons = map ? personCounts(map, states, now) : {};
  const personTotal = Object.values(persons).reduce((t, n) => t + n, 0);

  const toggle = (id: string) => setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const clear = () => setSelectedIds([]);
  const watch = () => navigate("/reid/live");
  const raiseCase = () => {
    if (!map || selected.length === 0) return;
    const ids = selected.map((s) => s.track.id);
    const anyUnregistered = selected.some((s) => !s.track.weapon);
    const caseId = createCase({
      title: `${ids.length === 1 ? "Weapon" : "Weapons"} ${ids.join(", ")} on the ${map.name}`,
      severity: anyUnregistered ? "critical" : "medium",
      site: siteKey(map.siteName),
      siteDisplay: map.siteName,
      assignedTo: ASSIGNEES[0],
      incidentIds: [],
      notes: [
        `Raised from the Re-ID map (${mapLabel(map)}).`,
        ...selected.map((s) => `${s.track.id} · ${s.track.weapon ?? "Unregistered"} · ${trackWhere(s)}`),
      ].join("\n"),
    });
    toast.success(`Case ${caseId} raised`, { description: `${ids.join(", ")} · assigned to ${ASSIGNEES[0].name}` });
    clear();
  };

  return (
    <div data-slot="reid-map-panel" className="overflow-hidden rounded-xl border border-border bg-card">
      <div data-slot="reid-map-panel-header" className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <MapPinned className="size-4 shrink-0 text-primary-ink" />
        <span className="text-base font-bold text-foreground">Re-ID Map</span>
        <span className="flex items-center gap-1 text-2xs font-semibold uppercase tracking-wider text-success">
          <span className="size-1.5 animate-pulse rounded-full bg-success" />Live
        </span>
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          <MapPicker maps={maps} map={map} countOn={countOn} onPick={(v) => { setMapId(v); clear(); }} />
          <Button variant="outline" size="icon" className="size-8" onClick={() => setOpen(true)} disabled={!map} aria-label="Enlarge map">
            <Maximize2 className="size-3.5" />
          </Button>
          <Button variant="ghost" className="gap-1 text-sm" onClick={watch}>
            Live Monitoring <ArrowUpRight className="size-3" />
          </Button>
        </div>
      </div>

      {!map ? (
        <div data-slot="reid-map-panel-empty" className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
          <MapPinned className="size-5" />
          No Re-ID map deployed yet. Deploy the Re-ID model with a calibrated site map to see it here.
        </div>
      ) : (
        /* Three columns when wide — counts, map, the weapons on it —
           stretched to one height; stacked when narrow. */
        <div data-slot="reid-map-panel-content" className="grid grid-cols-1 gap-4 p-4 @3xl:grid-cols-[minmax(0,180px)_minmax(0,1fr)_minmax(0,320px)]">
          <div data-slot="reid-map-panel-kpis" className="grid grid-cols-2 gap-3 @3xl:grid-cols-1 @3xl:grid-rows-2">
            <KpiCard label="Persons" value={personTotal} sub="inside the map now" tone="info" className="h-full min-h-[120px] bg-background" />
            <KpiCard
              label="Weapons"
              value={onMap.length}
              sub={unregistered > 0 ? `${unregistered} unregistered` : "all registered"}
              tone="severity-critical"
              className="h-full min-h-[120px] bg-background"
            />
          </div>

          <div data-slot="reid-map-panel-map" className="flex min-w-0 flex-col gap-2">
            <Button variant="ghost" size="icon-xs"
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Enlarge map"
              // Capped in height when wide, so the panel stays compact; the map keeps its shape, centred.
              className="block w-full overflow-hidden rounded-lg border border-border bg-media-raised transition-colors hover:border-primary/50 @3xl:h-72 @3xl:[&>svg]:h-full"
            >
              <TrackMap map={map} states={onMap} focusId={null} focusIds={selectedIds} size="mini" persons={persons} />
            </Button>
            <MapLegend />
          </div>

          {/* Out of flow when wide, so a long list scrolls instead of stretching the row. */}
          <div data-slot="reid-map-panel-track-list" className="relative min-w-0">
            <div className="flex max-h-80 min-w-0 flex-col rounded-xl border border-border bg-background @3xl:absolute @3xl:inset-0 @3xl:max-h-none">
              <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Weapons on this map · {onMap.length}</p>
              </div>
              <WeaponList map={map} states={onMap} persons={persons} selectedIds={selectedIds} onToggle={toggle} />
              <SelectionBar count={selected.length} onWatch={watch} onRaise={raiseCase} onClear={clear} />
            </div>
          </div>
        </div>
      )}

      {map && (
        <Modal open={open} onOpenChange={setOpen}>
          <ModalContent size="full">
            <ModalHeader
              icon={MapPinned}
              title={mapLabel(map)}
              description={`One floor · ${map.cameraIds.length} camera views · ${onMap.length} weapon${onMap.length === 1 ? "" : "s"}${unregistered ? ` (${unregistered} unregistered)` : ""} · ${personTotal} people`}
            />
            <ModalBody>
              <div data-slot="reid-map-modal-content" className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
                <div data-slot="reid-map-modal-map" className="flex min-w-0 flex-col gap-2">
                  <div className="overflow-hidden rounded-lg border border-border">
                    <TrackMap map={map} states={onMap} focusId={null} focusIds={selectedIds} size="full" persons={persons} onPick={toggle} />
                  </div>
                  <MapLegend full />
                </div>
                <div data-slot="reid-map-modal-side" className="flex min-w-0 flex-col gap-3">
                  <div className="grid grid-cols-2 gap-2">
                    <KpiCard label="Unregistered" value={unregistered} sub="no register match" tone="severity-critical" className="bg-background" />
                    <KpiCard label="Registered" value={onMap.length - unregistered} sub="on the register" tone="success" className="bg-background" />
                  </div>
                  <div className="flex min-h-0 flex-col rounded-xl border border-border bg-background">
                    <p className="border-b border-border px-3 py-2 text-2xs font-semibold uppercase tracking-widest text-muted-foreground">
                      Weapons on this map · {onMap.length}
                    </p>
                    <WeaponList map={map} states={onMap} persons={persons} selectedIds={selectedIds} onToggle={toggle} />
                    <SelectionBar count={selected.length} onWatch={watch} onRaise={raiseCase} onClear={clear} />
                  </div>
                </div>
              </div>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Close</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </div>
  );
}

/* ── Pieces ───────────────────────────────────────────────────────────── */

/** Map picker: the trigger shows the full "Site · Map" name on hover; options wrap instead of cutting off. */
function MapPicker({ maps, map, countOn, onPick }: {
  maps: ReidMap[];
  map: ReidMap | null;
  countOn: (id: string) => number;
  onPick: (id: string) => void;
}) {
  return (
    <Select value={map?.id ?? ""} onValueChange={onPick}>
      <Tooltip>
        <TooltipTrigger asChild>
          <SelectTrigger className="h-8 w-60 min-w-0 text-xs" aria-label={map ? `Re-ID map: ${mapLabel(map)}` : "Re-ID map"}>
            <SelectValue placeholder="Pick a map">{map ? mapLabel(map) : undefined}</SelectValue>
          </SelectTrigger>
        </TooltipTrigger>
        {map && <TooltipContent>{mapLabel(map)} · {countOn(map.id)} weapon{countOn(map.id) === 1 ? "" : "s"}</TooltipContent>}
      </Tooltip>
      <SelectContent className="max-w-[min(22rem,90vw)]">
        {maps.map((m) => {
          const n = countOn(m.id);
          return (
            <SelectItem key={m.id} value={m.id} className="items-start whitespace-normal py-2">
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-foreground">{m.name}</span>
                <span className="text-2xs text-muted-foreground">
                  {m.siteName} · <span className={n ? "text-warning" : undefined}>{n ? `${n} weapon${n === 1 ? "" : "s"}` : "idle"}</span>
                </span>
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

/** What the marks on the map mean — including that overlapping shapes are camera views, not floors. */
function MapLegend({ full }: { full?: boolean }) {
  return (
    <div data-slot="reid-map-legend" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
      <span className="flex items-center gap-1">
        <span className="size-2.5 rounded-sm border border-dashed border-muted-foreground bg-muted" />
        {full ? "Camera view — what one camera sees of this floor (views can overlap)" : "camera view"}
      </span>
      <span className="flex items-center gap-1"><Users className="size-3 text-info" />people in each view</span>
      <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-severity-critical" />weapon, last {TRAIL_SEC} s</span>
      {full && <span>Click weapons on the map or in the list to select several.</span>}
    </div>
  );
}

/** Weapons on the map, unregistered first, each with where it is and how many people share its camera's view. */
function WeaponList({ map, states, persons, selectedIds, onToggle }: {
  map: ReidMap;
  states: TrackState[];
  persons: Record<string, number>;
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  if (states.length === 0) {
    return <p className="m-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">No weapons on this map right now.</p>;
  }
  return (
    <ul data-slot="reid-weapon-list" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
      {states.map((st) => {
        const id = `${map.id}-${st.track.id}`;
        const on = selectedIds.includes(st.track.id);
        const people = st.cameraId ? persons[st.cameraId] ?? 0 : 0;
        return (
          <li key={st.track.id}
            className={cn(
              "flex items-start gap-2.5 rounded-lg border px-2.5 py-2 transition-colors",
              on ? "border-severity-critical/50 bg-severity-critical/10" : "border-border bg-card hover:border-primary/40"
            )}
          >
            <Checkbox id={id} checked={on} onCheckedChange={() => onToggle(st.track.id)} className="mt-0.5" aria-label={`Select ${st.track.id}`} />
            <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-sm font-semibold text-foreground">{st.track.id}</span>
                {st.track.weapon
                  ? <StatusBadge tone="neutral" dot={false}>Registered</StatusBadge>
                  : <StatusBadge tone="critical">Unregistered</StatusBadge>}
              </span>
              {st.track.weapon && <span className="block truncate text-xs text-foreground">{st.track.weapon}</span>}
              <span className="block truncate text-2xs text-muted-foreground">{trackWhere(st)}</span>
              {st.cameraId && (
                <span className="mt-0.5 flex items-center gap-1 text-2xs text-muted-foreground">
                  <Users className="size-3 text-info" />
                  {people} {people === 1 ? "person" : "people"} in {st.cameraId}'s view
                </span>
              )}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/** What to do with the selected weapons: watch them on the cameras, or raise a case. */
function SelectionBar({ count, onWatch, onRaise, onClear }: { count: number; onWatch: () => void; onRaise: () => void; onClear: () => void }) {
  if (count === 0) {
    return <p className="border-t border-border px-3 py-2 text-2xs text-muted-foreground">Select weapons to set them apart on the map, then watch them live or raise a case.</p>;
  }
  return (
    <div data-slot="reid-selection-bar" className="flex flex-wrap items-center gap-1.5 border-t border-border px-3 py-2">
      <span className="mr-auto text-xs font-semibold text-foreground">{count} selected</span>
      <Button variant="ghost" size="sm" onClick={onClear}>Clear</Button>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={onWatch}><Video className="size-3.5" />Watch live</Button>
      <Button size="sm" className="gap-1.5" onClick={onRaise}><Briefcase className="size-3.5" />Raise case</Button>
    </div>
  );
}
