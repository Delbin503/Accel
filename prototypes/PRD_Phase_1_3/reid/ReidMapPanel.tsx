import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Building2, FolderPlus, Maximize2, MapPinned, Users, Video } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { KpiCard } from "@accel/ui/components/shared/KpiCard";
import { Modal, ModalBody, ModalContent, ModalHeader } from "@accel/ui/components/shared/Modal";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { cn } from "@accel/ui/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";
import { useIncidentCasesStore } from "@/stores/useIncidentCasesStore";
import { carriedCaseId, carryCase } from "../../_shared/handoffCases";
import { floorsOf, mapLabel, useReidMapsStore, type ReidMap } from "./reidMaps";
import { BuildingView } from "./ReidBuildingView";
import { TrackMap, type TrackedPerson } from "./ReidTracking";
import { TRAIL_SEC, allTrackStates, nextCamera, personCounts, type TrackState } from "./weaponTracks";
import { currentPrototype } from "../../_shared/protoRoutes";
import { Tabs, TabsList, TabsTrigger } from "@accel/ui/components/ui/tabs";
import { TraineeTag } from "./ReidDetections";
import { activityLine, fmtSec } from "./personActivity";
import type { ReidPerson } from "./reidPeople";

/* Re-ID map for the customizable dashboard — the same map Live Monitoring's
   Tracking tab draws, with how many people and weapons are inside it now.

   What it is for: spotting a weapon that shouldn't be there and acting on it.
   So the enlarged map leads with what needs attention (unregistered weapons
   and the people near them); unregistered weapons come first in the list,
   each saying who carries it and where it is heading; and any number of
   weapons can be selected to set them apart on the map, then watched or
   raised as a case.

   A map is one floor. The shaded area is what the cameras cover; each dashed
   outline is one camera's view — where two cameras overlap, the outlines
   overlap; they are not floors. */

const byConcern = (a: TrackState, b: TrackState) =>
  Number(!!a.track.weapon) - Number(!!b.track.weapon) || a.track.id.localeCompare(b.track.id);

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function ReidMapPanel() {
  const navigate = useNavigate();
  const maps = useReidMapsStore((s) => s.maps);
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
  const unregisteredList = onMap.filter((s) => !s.track.weapon);
  const unregistered = unregisteredList.length;
  const persons = map ? personCounts(map, states, now) : {};
  const personTotal = Object.values(persons).reduce((t, n) => t + n, 0);

  const toggle = (id: string) => setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const clear = () => setSelectedIds([]);
  const selectUnregistered = () => setSelectedIds(unregisteredList.map((s) => s.track.id));
  const raiseCase = useRaiseCase(maps, map);
  // In the Re-ID module, its own Live Monitoring; in the dashboard, the app's /live.
  const watch = () => navigate(currentPrototype() === "PRD_Phase_1_3" ? "/reid/live" : "/live");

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
          <Button variant="secondary" className="gap-1.5" onClick={watch}>
            <Video className="size-3.5" />
            Live Monitoring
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
            {/* A plain item, not an icon Button — icon sizes shrink any svg inside to icon size. */}
            <ItemButton variant="plain"
              onClick={() => setOpen(true)}
              aria-label="Enlarge map"
              // Capped in height when wide, so the panel stays compact; the map keeps its shape, centred.
              className="block w-full overflow-hidden rounded-lg border border-border bg-media-raised hover:border-primary/50 @3xl:h-72 @3xl:[&>svg]:h-full"
            >
              <TrackMap map={map} states={onMap} focusId={null} focusIds={selectedIds} size="mini" persons={persons} />
            </ItemButton>
            <MapLegend />
          </div>

          {/* Out of flow when wide, so a long list scrolls instead of stretching the row. */}
          <div data-slot="reid-map-panel-track-list" className="relative min-w-0">
            <div className="flex max-h-80 min-w-0 flex-col rounded-xl border border-border bg-background @3xl:absolute @3xl:inset-0 @3xl:max-h-none">
              <ListHeader count={onMap.length} unregistered={unregistered} onSelectUnregistered={selectUnregistered} />
              <WeaponList map={map} states={onMap} selectedIds={selectedIds} onToggle={toggle} onWatch={watch} />
              <SelectionBar count={selected.length} onWatch={watch} onClear={clear} onRaise={() => raiseCase(selected)} />
            </div>
          </div>
        </div>
      )}

      <ReidMapModal
        open={open}
        onOpenChange={setOpen}
        map={map}
        maps={maps}
        states={states}
        now={now}
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onWatch={watch}
      />
    </div>
  );
}

/* ── Raise case ───────────────────────────────────────────────────────── */

/** Raise case: creates an Open incident case for the given weapons and opens
    it in Incident Cases (a separate prototype — the case is carried over). */
function useRaiseCase(maps: ReidMap[], map: ReidMap | null) {
  const user = useAuthStore((s) => s.user);
  return (list: TrackState[]) => {
    if (!map || list.length === 0) return;
    const mapOf = (s: TrackState) => maps.find((m) => m.id === s.mapId);
    const placeName = (m: ReidMap) => `${m.siteName} ${m.floor ? `${m.floor} ` : ""}${m.name.replace(/ map$/i, "")}`;
    const ids = list.map((s) => s.track.id).join(", ");
    const threats = list.filter((s) => !s.track.weapon);
    const listMaps = [...new Set(list.map((s) => s.mapId))].map((id) => maps.find((m) => m.id === id)).filter((m): m is ReidMap => !!m);
    const place = listMaps.length === 1 ? placeName(listMaps[0]) : `${map.siteName} ${map.building ?? ""}`.trim();
    const { createCase, deleteCase } = useIncidentCasesStore.getState();
    const draftId = createCase({
      title: threats.length
        ? `Unregistered weapon${threats.length === 1 ? "" : "s"} — ${place} (${ids})`
        : `Weapon tracks — ${place} (${ids})`,
      severity: threats.length ? "critical" : "medium",
      site: map.siteName.split(" ")[0].toLowerCase(),
      siteDisplay: map.siteName,
      assignedTo: { name: user?.name ?? "Delbin Arkar", id: (user?.id ?? "usr-001").toUpperCase(), role: user?.role === "owner" ? "owner" : undefined },
      incidentIds: [],
      notes: [
        `Raised from the Re-ID map (${listMaps.length === 1 ? mapLabel(listMaps[0]) : `${map.siteName} · ${map.building ?? ""}`}).`,
        ...list.map((s) => {
          const floor = mapOf(s)?.floor;
          const where = s.cameraId ? `in ${s.cameraId}` : `last seen ${s.lastCameraId ?? "—"}`;
          const next = nextCamera(s);
          const who = s.track.weapon ? `${s.track.weapon}${s.track.holder ? `, issued to ${s.track.holder}` : ""}` : "unregistered, carried by an unidentified person";
          return `${s.track.id}${floor ? ` (${floor})` : ""}: ${who}; ${where}${next ? `, heading to ${next}` : ""}${s.track.fromFloor ? `; came from ${s.track.fromFloor}` : ""}.`;
        }),
      ].join("\n"),
    });
    const draft = useIncidentCasesStore.getState().cases.find((c) => c.id === draftId);
    deleteCase(draftId);
    if (!draft) return;
    const id = carriedCaseId();
    carryCase({
      ...draft,
      id,
      activity: draft.activity.map((a) => ({ ...a, description: `Raised from the Re-ID map for ${ids}.` })),
    });
    window.location.assign(`/PRD_Incident_Cases/?p=${encodeURIComponent(`/incidents/${id}`)}`);
  };
}

/* ── Enlarged map ─────────────────────────────────────────────────────── */

/**
 * The enlarged Re-ID map — the dashboard's Re-ID Map card and Live
 * Monitoring's Tracking tab both open this one. A multi-floor building gets a
 * tab per floor; it leads with the unregistered weapons, lists every weapon
 * (unregistered first), and any number can be selected to set them apart,
 * then watched live or raised as a case.
 */
export function ReidMapModal({ open, onOpenChange, map, maps, states, now, selectedIds, onSelectedIdsChange, onWatch, people, onWatchPerson }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  map: ReidMap | null;
  maps: ReidMap[];
  states: TrackState[];
  /** Seconds — drives the people counts in each camera view. */
  now: number;
  selectedIds: string[];
  onSelectedIdsChange: (ids: string[]) => void;
  /** Watch live: the weapons to follow (the selection, or one row's weapon). */
  onWatch: (trackIds: string[]) => void;
  /** Re-ID person tracks (Trainee 01…). Given, the side list gets a People tab. */
  people?: ReidPerson[];
  /** Watch live: the trainee to follow. */
  onWatchPerson?: (personId: string) => void;
}) {
  const [floorId, setFloorId] = React.useState<string | null>(null);
  const [sideTab, setSideTab] = React.useState<"weapons" | "people">("weapons");
  /* Trainees followed on the map — a fresh start each time the modal opens. */
  const [personIds, setPersonIds] = React.useState<string[]>([]);
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setPersonIds([]);
  }
  const raiseCase = useRaiseCase(maps, map);
  if (!map) return null;

  const onMap = states.filter((s) => s.mapId === map.id).sort(byConcern);
  const unregisteredList = onMap.filter((s) => !s.track.weapon);
  const unregistered = unregisteredList.length;
  const persons = personCounts(map, states, now);
  const personTotal = Object.values(persons).reduce((t, n) => t + n, 0);

  /* A multi-floor building: a tab per floor. */
  const floors = floorsOf(maps, map);
  const multi = floors.length > 1;
  const activeFloorId = floors.some((f) => f.id === floorId) ? (floorId as string) : map.id;
  const inBuilding = states.filter((s) => floors.some((f) => f.id === s.mapId)).sort(byConcern);
  const buildingPersons = Object.assign({}, ...floors.map((f) => personCounts(f, states, now))) as Record<string, number>;
  const buildingThreats = inBuilding.filter((s) => !s.track.weapon);
  /* What the enlarged view works on: the whole building, or the one floor. */
  const scope = multi ? inBuilding : onMap;
  const scopeThreats = multi ? buildingThreats : unregisteredList;
  const scopeSelected = scope.filter((s) => selectedIds.includes(s.track.id));

  const toggle = (id: string) => onSelectedIdsChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  const clear = () => onSelectedIdsChange([]);
  const selectScopeThreats = () => onSelectedIdsChange(scopeThreats.map((s) => s.track.id));
  const watchOne = (id: string) => onWatch([id]);
  /* People on this floor (or in the building), in trainee order. */
  const scopePeople = (people ?? [])
    .filter((p) => (multi ? floors.some((f) => f.id === p.mapId) : p.mapId === map.id))
    .sort((a, b) => a.trainee.no - b.trainee.no);
  const showPeople = !!people && sideTab === "people";
  const followed = scopePeople.filter((p) => personIds.includes(p.id));
  const tracked: TrackedPerson[] = followed.map((p) => ({ id: p.id, label: p.trainee.label, cameraId: p.cameraId, weaponTrackId: p.weaponTrackId }));
  /* Following a trainee shows their floor, so they appear on the map at once. */
  const togglePerson = (p: ReidPerson) => {
    const on = personIds.includes(p.id);
    setPersonIds(on ? personIds.filter((x) => x !== p.id) : [...personIds, p.id]);
    if (!on && multi) setFloorId(p.mapId);
  };
  const personList = (list: ReidPerson[]) => (
    <PersonList people={list} states={states} now={now * 1000} selectedIds={personIds} onToggle={togglePerson} onWatch={(id) => onWatchPerson?.(id)} />
  );

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent size="full">
        <ModalHeader
          icon={multi ? Building2 : MapPinned}
          title={multi ? map.building : mapLabel(map)}
          description={multi
            ? `${plural(floors.length, "floor")} · ${plural(inBuilding.length, "weapon")}${buildingThreats.length ? ` (${buildingThreats.length} unregistered)` : ""}`
            : `One floor · ${plural(map.cameraIds.length, "camera view")} · ${plural(onMap.length, "weapon")}${unregistered ? ` (${unregistered} unregistered)` : ""} · ${plural(personTotal, "person").replace("persons", "people")}`}
        />
        <ModalBody>
          <div data-slot="reid-map-modal-content" className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
            <div data-slot="reid-map-modal-map" className="flex min-w-0 flex-col gap-2">
              {multi ? (
                <BuildingView
                  floors={floors}
                  states={inBuilding}
                  persons={buildingPersons}
                  tracked={tracked}
                  selectedIds={selectedIds}
                  onToggle={toggle}
                  activeId={activeFloorId}
                  onActive={setFloorId}
                />
              ) : (
                <div className="overflow-hidden rounded-lg border border-border">
                  <TrackMap map={map} states={onMap} focusId={null} focusIds={selectedIds} size="full" persons={persons} tracked={tracked} onPick={toggle} />
                </div>
              )}
              <MapLegend full />
            </div>
            {/* As tall as the map when side by side; the weapon list scrolls inside. */}
            <div data-slot="reid-map-modal-side" className="relative min-w-0">
              <div className="flex min-h-0 flex-col gap-3 lg:absolute lg:inset-0">
              <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-border bg-background">
                {people && (
                  <Tabs data-slot="reid-map-modal-side-tabs" value={sideTab} onValueChange={(v) => setSideTab(v as "weapons" | "people")} className="flex-shrink-0 gap-0">
                    <TabsList variant="line" aria-label="Weapons or people" className="w-full items-stretch rounded-none border-b border-border p-0 group-data-[orientation=horizontal]/tabs:h-auto gap-0">
                      <TabsTrigger value="weapons" className={SIDE_TAB}>Weapons <span className="rounded-full bg-severity-critical/15 px-1.5 text-3xs font-bold text-severity-critical">{scope.length}</span></TabsTrigger>
                      <TabsTrigger value="people" className={SIDE_TAB}>People <span className="rounded-full bg-info/15 px-1.5 text-3xs font-bold text-info">{scopePeople.length}</span></TabsTrigger>
                    </TabsList>
                  </Tabs>
                )}
                {showPeople ? (
                  <>
                    <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                      <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">{multi ? "People in this building" : "People on this floor"} · {scopePeople.length}</p>
                    </div>
                    {multi ? (
                      <div data-slot="reid-person-floors" className="min-h-0 flex-1 overflow-y-auto">
                        {floors.map((f) => {
                          const list = scopePeople.filter((p) => p.mapId === f.id);
                          if (list.length === 0) return null;
                          return (
                            <div key={f.id} data-slot="reid-person-floor">
                              <p className="px-3 pt-2 text-2xs font-semibold text-muted-foreground">
                                <span className="font-mono text-foreground">{f.floor}</span> · {f.name.replace(/ map$/i, "")}
                              </p>
                              {personList(list)}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      personList(scopePeople)
                    )}
                  </>
                ) : (
                <>
                <ListHeader label={multi ? "Weapons in this building" : "Weapons on this floor"} count={scope.length} unregistered={scopeThreats.length} onSelectUnregistered={selectScopeThreats} />
                {multi ? (
                  /* Grouped by floor, top floor first. */
                  <div data-slot="reid-weapon-floors" className="min-h-0 flex-1 overflow-y-auto">
                    {floors.map((f) => {
                      const st = inBuilding.filter((s) => s.mapId === f.id);
                      if (st.length === 0) return null;
                      return (
                        <div key={f.id} data-slot="reid-weapon-floor">
                          <p className="px-3 pt-2 text-2xs font-semibold text-muted-foreground">
                            <span className="font-mono text-foreground">{f.floor}</span> · {f.name.replace(/ map$/i, "")}
                          </p>
                          <WeaponList map={f} states={st} selectedIds={selectedIds} onToggle={toggle} onWatch={watchOne} />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <WeaponList map={map} states={onMap} selectedIds={selectedIds} onToggle={toggle} onWatch={watchOne} />
                )}
                <SelectionBar count={scopeSelected.length} onWatch={() => onWatch(scopeSelected.map((s) => s.track.id))} onClear={clear} onRaise={() => raiseCase(scopeSelected)} />
                </>
                )}
              </div>
              </div>
            </div>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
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
        {map && <TooltipContent>{mapLabel(map)} · {plural(countOn(map.id), "weapon")}</TooltipContent>}
      </Tooltip>
      <SelectContent className="max-w-[min(22rem,90vw)]">
        {maps.map((m) => {
          const n = countOn(m.id);
          return (
            <SelectItem key={m.id} value={m.id} className="items-start whitespace-normal py-2">
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-foreground">{m.name}</span>
                <span className="text-2xs text-muted-foreground">
                  {m.siteName} · <span className={n ? "text-warning" : undefined}>{n ? plural(n, "weapon") : "idle"}</span>
                </span>
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

/** What the marks on the map mean. The enlarged map says "One floor" on the map itself, so its key is shorter. */
function MapLegend({ full }: { full?: boolean }) {
  return (
    <div data-slot="reid-map-legend" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
      {!full && (
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm border border-dashed border-muted-foreground bg-muted" />
          camera view
        </span>
      )}
      <span className="flex items-center gap-1"><Users className="size-3 text-info" />people in each view</span>
      <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-severity-critical" />unregistered weapon</span>
      <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-muted-foreground" />registered weapon</span>
      {!full && <span>trails: last {TRAIL_SEC} s</span>}
    </div>
  );
}

function ListHeader({ label = "Weapons on this floor", count, unregistered, onSelectUnregistered }: { label?: string; count: number; unregistered: number; onSelectUnregistered: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
      <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">{label} · {count}</p>
      {unregistered > 0 && (
        <Button variant="link" type="button" onClick={onSelectUnregistered} className="h-auto border-0 p-0 text-xs font-semibold">
          Select unregistered
        </Button>
      )}
    </div>
  );
}

/**
 * Weapons on the map, unregistered first. Each says who carries it, where it
 * is and where it is heading.
 */
function WeaponList({ map, states, selectedIds, onToggle, onWatch }: {
  map: ReidMap;
  states: TrackState[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onWatch: (trackId: string) => void;
}) {
  if (states.length === 0) {
    return <p className="m-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">No weapons on this floor right now.</p>;
  }
  return (
    <ul data-slot="reid-weapon-list" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
      {states.map((st) => {
        const id = `${map.id}-${st.track.id}`;
        const on = selectedIds.includes(st.track.id);
        const threat = !st.track.weapon;
        return (
          <li key={st.track.id}
            className={cn(
              CARD,
              on
                ? threat ? "border-severity-critical/50 bg-severity-critical/10" : "border-foreground/30 bg-muted"
                : "border-border bg-background hover:border-primary/40"
            )}
          >
            <Checkbox id={id} checked={on} onCheckedChange={() => onToggle(st.track.id)} className="mt-0.5" aria-label={`Select ${st.track.id}`} />
            <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-sm font-semibold text-foreground">{st.track.id}</span>
                {threat
                  ? <StatusBadge tone="critical">Unregistered</StatusBadge>
                  : <StatusBadge tone="neutral" dot={false}>Registered</StatusBadge>}
              </span>
              {/* Same lines as the Tracking tab's cards: what it is · how long in view, then who has it. No camera names. */}
              <span className="mt-1 block truncate text-xs text-foreground">
                {st.track.weapon ?? "Unregistered weapon"}
                <span className="text-muted-foreground"> · {viewLine(st)}</span>
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {threat ? "Carried by an unidentified person" : st.track.holder ? `Held by ${st.track.holder}` : "Holder not identified"}
              </span>
            </label>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" className="shrink-0" onClick={() => onWatch(st.track.id)} aria-label={`Watch ${st.track.id} live`}>
                  <Video className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Watch {st.track.id} live{st.cameraId ? ` on ${st.cameraId}` : ""}</TooltipContent>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

/* Cards match the Live Monitoring Tracking tab's: background fill, id + status, then two short lines. */
const CARD = "flex items-start gap-2.5 rounded-lg border px-2.5 py-2 transition-colors";

/** "in view 5 s" / "just in view" / "out of view 12 s" — no camera name. */
function viewLine(st: TrackState) {
  if (!st.cameraId) return `out of view ${fmtSec(st.sinceSec)}`;
  return st.sinceSec < 1 ? "just in view" : `in view ${fmtSec(st.sinceSec)}`;
}

const SIDE_TAB = "h-auto rounded-none border-0 border-b-2 border-transparent -mb-px gap-1.5 py-2.5 font-semibold text-muted-foreground hover:text-foreground after:hidden data-[state=active]:border-primary data-[state=active]:text-foreground dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-primary text-xs";

/**
 * Trainees on the map — the same card as a weapon: tag + status, the weapon
 * they carry, what they're doing. Ticking one sets their weapon apart on the map.
 */
function PersonList({ people, states, now, selectedIds, onToggle, onWatch }: {
  people: ReidPerson[];
  states: TrackState[];
  /** Milliseconds. */
  now: number;
  /** The trainees followed on the map. */
  selectedIds: string[];
  onToggle: (person: ReidPerson) => void;
  onWatch: (personId: string) => void;
}) {
  if (people.length === 0) {
    return <p className="m-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">Nobody is being tracked here right now.</p>;
  }
  return (
    <ul data-slot="reid-person-list" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
      {people.map((p) => {
        const id = `person-${p.id}`;
        const weapon = p.weaponTrackId ? states.find((s) => s.track.id === p.weaponTrackId) : undefined;
        const on = selectedIds.includes(p.id);
        const line = activityLine(p, now);
        return (
          <li key={p.id}
            className={cn(CARD, on ? "border-info/50 bg-info/10" : "border-border bg-background hover:border-primary/40")}
          >
            <Checkbox id={id} checked={on} onCheckedChange={() => onToggle(p)} className="mt-0.5" aria-label={`Follow ${p.trainee.label} on the map`} />
            <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
              <span className="flex flex-wrap items-center gap-1.5">
                <TraineeTag trainee={p.trainee} size="sm" />
                {p.status === "locked"
                  ? <StatusBadge tone="success">Locked</StatusBadge>
                  : <StatusBadge tone="warning">Searching</StatusBadge>}
                {p.weaponTrackId && <span className="ml-auto shrink-0 font-mono text-2xs font-semibold text-muted-foreground">{p.weaponTrackId}</span>}
              </span>
              {/* Same lines as the Tracking tab's People cards; no camera names. */}
              <span className="mt-1 block truncate text-xs text-foreground">
                {weapon ? (
                  <>
                    {weapon.track.weapon ?? "Unregistered weapon"}
                    <span className="text-muted-foreground"> · {viewLine(weapon)}</span>
                  </>
                ) : (
                  "No weapon"
                )}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">{line.short} · {line.when}</span>
            </label>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" className="shrink-0" onClick={() => onWatch(p.id)} aria-label={`Watch ${p.trainee.label} live`}>
                  <Video className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Watch {p.trainee.label} live{p.cameraId ? ` on ${p.cameraId}` : ""}</TooltipContent>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

/** What to do with the selected weapons: watch them on the cameras, or raise a case for them. */
function SelectionBar({ count, onWatch, onClear, onRaise }: { count: number; onWatch: () => void; onClear: () => void; onRaise: () => void }) {
  if (count === 0) {
    return <p className="border-t border-border px-3 py-2 text-2xs text-muted-foreground">Select any number of weapons to set them apart on the map, then watch them live or raise a case.</p>;
  }
  return (
    <div data-slot="reid-selection-bar" className="flex flex-col gap-2 border-t border-border px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{count} selected</span>
        <Button variant="ghost" size="xs" onClick={onClear}>Clear</Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onRaise}><FolderPlus className="size-3.5" />Raise case</Button>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onWatch}><Video className="size-3.5" />Watch live</Button>
      </div>
    </div>
  );
}
