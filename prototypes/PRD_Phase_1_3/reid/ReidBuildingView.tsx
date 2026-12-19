import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { cn } from "@accel/ui/lib/utils";
import type { ReidMap } from "./reidMaps";
import { TrackMap, type TrackedPerson } from "./ReidTracking";
import type { TrackState } from "./weaponTracks";

/* Multi-floor Re-ID maps — a building is several floor maps (one per floor),
   shown one floor at a time on the full map. The floor tabs say which floors
   have weapons; the count turns red when any of them is unregistered. */

export function BuildingView({
  floors,
  states,
  persons,
  tracked,
  selectedIds,
  onToggle,
  activeId,
  onActive,
}: {
  /** The building's floors, top floor first. */
  floors: ReidMap[];
  /** Weapons on every floor. */
  states: TrackState[];
  persons: Record<string, number>;
  /** Trainees followed on the map. */
  tracked?: TrackedPerson[];
  selectedIds: string[];
  onToggle: (trackId: string) => void;
  /** The floor on the map. */
  activeId: string;
  onActive: (floorId: string) => void;
}) {
  const on = (f: ReidMap) => states.filter((s) => s.mapId === f.id);
  const active = floors.find((f) => f.id === activeId) ?? floors[0];

  return (
    <div data-slot="reid-building-view" className="flex min-w-0 flex-col gap-3">
      <SegmentedControl type="single" variant="outline" value={active.id} onValueChange={(v) => v && onActive(v)} aria-label="Floor">
        {floors.map((f) => {
          const st = on(f);
          const threats = st.filter((s) => !s.track.weapon).length;
          return (
            <SegmentedControlItem key={f.id} value={f.id} className="gap-2">
              <span className="font-mono font-bold">{f.floor}</span>
              <span>{f.name.replace(/ map$/i, "")}</span>
              {st.length > 0 && (
                <span
                  aria-label={`${st.length} weapon${st.length === 1 ? "" : "s"}${threats ? `, ${threats} unregistered` : ""}`}
                  className={cn("rounded-full px-1.5 text-2xs font-bold tabular-nums",
                    threats ? "bg-severity-critical/15 text-severity-critical" : "bg-muted text-muted-foreground")}
                >
                  {st.length}
                </span>
              )}
            </SegmentedControlItem>
          );
        })}
      </SegmentedControl>
      <div className="overflow-hidden rounded-lg border border-border">
        <TrackMap map={active} states={on(active)} focusId={null} focusIds={selectedIds} size="full" persons={persons} tracked={tracked} onPick={onToggle} />
      </div>
    </div>
  );
}
