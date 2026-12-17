import * as React from "react";
import { Crosshair, Maximize2, MapPinned, Pin, PinOff } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from "@accel/ui/components/shared/Modal";
import { cn } from "@accel/ui/lib/utils";
import { mapLabel, type ReidMap } from "./reidMaps";
import { TRAIL_SEC, trackMapFrame, trackWhere, type TrackState } from "./weaponTracks";
import { ItemButton } from "@accel/ui/components/ui/item";
import { DetSection, TraineeTag } from "./ReidDetections";
import { activityLine } from "./personActivity";
import type { ReidPerson } from "./reidPeople";

/* Re-ID tracking — the Live Monitoring pieces.

   · TrackingPanel   the rail tab: active tracks, a map picker, the mini map
   · MapExpandModal  the enlarged map — every weapon on it, with trails
   · WeaponBadges    the W-xx chips on camera tiles

   The mini map only draws the weapon in focus (the pinned one, or whatever's
   in the main camera); the enlarged view is where every weapon shows. */

/* ── Map drawing ──────────────────────────────────────────────────────── */

/* The map is ONE floor, drawn as a floor plan: a metre grid, the area the
   cameras cover as one flat shade (overlapping views don't stack into what
   looks like extra floors), each camera's own view as a dashed outline with
   sightlines back to the camera that sees it.

   Weapons are coloured by what they mean: unregistered (no match on the
   weapon register) in critical red, registered in neutral grey. Picking
   weapons sets them apart — solid trail, target brackets, filled chip, their
   camera's view outlined — and fades the rest. Any number can be picked. */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Places each label chip beside its dot where it covers no other chip, dot,
 * camera label or headcount — trying the corners and sides close in first,
 * then further out (drawn with a leader line). Falls back to the spot with the
 * least overlap when the map is too crowded for a clean one.
 */
function placeLabels(
  dots: { id: string; x: number; y: number; w: number; h: number; r: number }[],
  obstacles: Box[],
  W: number,
  H: number
): Record<string, Box & { far: boolean }> {
  const placed: Box[] = [];
  const out: Record<string, Box & { far: boolean }> = {};
  const dotBoxes = dots.map((d) => ({ x: d.x - d.r - 2, y: d.y - d.r - 2, w: d.r * 2 + 4, h: d.r * 2 + 4 }));
  for (const d of dots) {
    let best: (Box & { far: boolean }) | null = null;
    let bestHits = Infinity;
    for (const reach of [1, 2.6]) {
      const g = (d.r + 3) * reach;
      const spots: [number, number][] = [
        [d.x + g, d.y - g - d.h], [d.x - g - d.w, d.y - g - d.h], [d.x + g, d.y + g], [d.x - g - d.w, d.y + g],
        [d.x + g + 2, d.y - d.h / 2], [d.x - g - 2 - d.w, d.y - d.h / 2], [d.x - d.w / 2, d.y - g - d.h - 2], [d.x - d.w / 2, d.y + g + 2],
      ];
      for (const [x, y] of spots) {
        const box = { x, y, w: d.w, h: d.h };
        if (x < 2 || y < 2 || x + d.w > W - 2 || y + d.h > H - 2) continue;
        const hits = [...placed, ...obstacles, ...dotBoxes].filter((o) => overlaps(box, o)).length;
        if (hits < bestHits) {
          best = { ...box, far: reach > 1 };
          bestHits = hits;
        }
        if (hits === 0) break;
      }
      if (bestHits === 0) break;
    }
    const chosen = best ?? { x: d.x + d.r + 3, y: d.y - d.r - 3 - d.h, w: d.w, h: d.h, far: false };
    placed.push(chosen);
    out[d.id] = chosen;
  }
  return out;
}

export function TrackMap({
  map,
  states,
  focusId,
  focusIds,
  highlightCameraId,
  size,
  persons,
  onPick,
}: {
  map: ReidMap;
  /** The weapons to draw. */
  states: TrackState[];
  /** The selected weapon; null draws every weapon alike. */
  focusId: string | null;
  /** Several selected weapons at once (the dashboard's map); wins over `focusId` when given. */
  focusIds?: string[];
  /** The zone to light up; defaults to the selected weapons' cameras. */
  highlightCameraId?: string | null;
  size: "mini" | "full";
  /** People in each camera's zone; drawn in the zone when given. */
  persons?: Record<string, number>;
  onPick?: (trackId: string) => void;
}) {
  const frame = trackMapFrame(map, size);
  if (!frame) return null;
  const { full, W, H, zones, poses, minX, maxX, minY, maxY, scale, offX, offY, px, py } = frame;
  const mapMid = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };

  const selected = new Set(focusIds ?? (focusId ? [focusId] : []));
  const isSel = (st: TrackState) => selected.has(st.track.id);
  const focusedList = states.filter(isSel);
  const anySel = focusedList.length > 0;
  /* The zones to light up: the given camera, else every selected weapon's camera. */
  const litCameras = new Set(highlightCameraId ? [highlightCameraId] : focusedList.flatMap((st) => (st.cameraId ? [st.cameraId] : [])));

  /* Metre grid over the whole drawing, a stronger line every 5 m. */
  const gx0 = Math.floor(minX - offX / scale);
  const gx1 = Math.ceil(minX + (W - offX) / scale);
  const gy0 = Math.floor(minY - offY / scale);
  const gy1 = Math.ceil(minY + (H - offY) / scale);
  const gridX = Array.from({ length: Math.max(0, gx1 - gx0 + 1) }, (_, i) => gx0 + i);
  const gridY = Array.from({ length: Math.max(0, gy1 - gy0 + 1) }, (_, i) => gy0 + i);

  // Zone marks in screen space: the camera label (mini only — the full map labels the camera itself) and the headcount.
  const camFs = 11;
  const zoneMarks = map.cameraIds.flatMap((c) => {
    const z = zones[c];
    if (!z || z.length < 3) return [];
    const cx = z.reduce((s, m) => s + m.x, 0) / z.length;
    const cy = z.reduce((s, m) => s + m.y, 0) / z.length;
    /* Zones overlap in the middle of a map, so the headcount sits out toward
       the zone's far corner — the vertex farthest from the map's centre. */
    const far = z.reduce((best, m) => (Math.hypot(m.x - mapMid.x, m.y - mapMid.y) > Math.hypot(best.x - mapMid.x, best.y - mapMid.y) ? m : best), z[0]);
    return [{ id: c, zone: z, lx: px(cx), ly: py(cy), hx: px(cx + (far.x - cx) * 0.6), hy: py(cy + (far.y - cy) * 0.6) }];
  });

  /* Each camera's sightlines: to the two corners of its view furthest apart as
     seen from the camera, so the view reads as that camera's cone. */
  const sightlines = poses.flatMap(({ id, pose }) => {
    const z = zones[id];
    if (!z || z.length < 3) return [];
    const look = Math.atan2(pose.dy, pose.dx);
    const rel = (m: { x: number; y: number }) => {
      let a = Math.atan2(m.y - pose.y, m.x - pose.x) - look;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    };
    const sorted = [...z].sort((a, b) => rel(a) - rel(b));
    return [{ id, from: { x: px(pose.x), y: py(pose.y) }, ends: [sorted[0], sorted[sorted.length - 1]].map((m) => ({ x: px(m.x), y: py(m.y) })) }];
  });

  const obstacles: Box[] = [
    ...zoneMarks.flatMap((m) => {
      const head = persons ? [full ? { x: m.hx - 22, y: m.hy - 10, w: 40, h: 16 } : { x: m.hx - 12, y: m.hy - 6, w: 20, h: 10 }] : [];
      const lw = camFs * 0.62 * m.id.replace("Cam-", "C").length;
      return full ? head : [{ x: m.lx - lw / 2, y: m.ly - camFs / 2, w: lw, h: camFs }, ...head];
    }),
    ...poses.map(({ pose }) => ({ x: px(pose.x) - 30, y: py(pose.y) - 12, w: 60, h: 40 })),
  ];

  // Weapon labels: the selected ones first, so they get the best spots.
  const fs = full ? 14 : 9;
  const chipText = (st: TrackState) => (isSel(st) && st.cameraId ? `${st.track.id} · ${st.cameraId}` : st.track.id);
  const dotR = (st: TrackState) => (isSel(st) ? (full ? 8 : 5) : full ? 6 : 4);
  const order = [...states].sort((a, b) => Number(isSel(b)) - Number(isSel(a)) || Number(!b.track.weapon) - Number(!a.track.weapon));
  const labels = placeLabels(
    order.map((st) => ({
      id: st.track.id,
      x: px(st.pos.x),
      y: py(st.pos.y),
      w: chipText(st).length * fs * 0.62 + (full ? 14 : 8),
      h: fs + (full ? 8 : 5),
      r: dotR(st),
    })),
    obstacles,
    W,
    H
  );
  const faded = (st: TrackState) => anySel && !isSel(st);
  /* Unregistered weapons are the threat — red; registered ones are grey. */
  const tone = (st: TrackState) =>
    st.track.weapon
      ? { stroke: "stroke-media-foreground/70", fill: "fill-media-foreground/80", halo: "fill-media-foreground/15", chipText: "fill-media-foreground/85", chipStroke: "stroke-media-foreground/50", selFill: "fill-media-foreground/90", selText: "fill-media" }
      : { stroke: "stroke-severity-critical", fill: "fill-severity-critical", halo: "fill-severity-critical/20", chipText: "fill-severity-critical", chipStroke: "stroke-severity-critical", selFill: "fill-severity-critical", selText: "fill-media-foreground" };
  const scaleM = full ? 5 : 0;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${mapLabel(map)}, one floor, ${map.cameraIds.length} camera views, ${states.length} weapon${states.length === 1 ? "" : "s"}${anySel ? `, ${focusedList.map((st) => st.track.id).join(", ")} selected` : ""}`} className="block h-auto w-full">
      <rect width={W} height={H} className="fill-media-raised" />

      {/* Floor-plan grid, 1 m apart. */}
      <g data-slot="track-map-grid" strokeWidth={1}>
        {gridX.map((g) => <line key={`gx${g}`} x1={px(g)} x2={px(g)} y1={0} y2={H} className={g % 5 === 0 ? "stroke-media-foreground/10" : "stroke-media-foreground/5"} />)}
        {gridY.map((g) => <line key={`gy${g}`} x1={0} x2={W} y1={py(g)} y2={py(g)} className={g % 5 === 0 ? "stroke-media-foreground/10" : "stroke-media-foreground/5"} />)}
      </g>

      {/* The covered area as ONE flat shade: the group's opacity is applied
          once, so where views overlap it doesn't get darker. */}
      <g data-slot="track-map-coverage" opacity={0.09}>
        {zoneMarks.map((m) => (
          <polygon key={m.id} points={m.zone.map((p) => `${px(p.x)},${py(p.y)}`).join(" ")} className="fill-media-foreground" />
        ))}
      </g>

      {/* Sightlines from each camera to its view. */}
      {sightlines.map((s) =>
        s.ends.map((e, i) => (
          <line key={`${s.id}-${i}`} x1={s.from.x} y1={s.from.y} x2={e.x} y2={e.y} strokeWidth={1} strokeDasharray="2 5"
            className={litCameras.has(s.id) ? "stroke-media-foreground/60" : "stroke-media-foreground/20"} />
        ))
      )}

      {/* Each camera's view: a thin dashed outline; the selected weapons' cameras solid. */}
      {zoneMarks.map((m) => {
        const on = litCameras.has(m.id);
        return (
          <polygon
            key={m.id}
            points={m.zone.map((p) => `${px(p.x)},${py(p.y)}`).join(" ")}
            fill="none"
            strokeWidth={on ? (full ? 2.5 : 1.5) : 1}
            strokeLinejoin="round"
            strokeDasharray={on ? undefined : full ? "6 6" : "3 3"}
            className={on ? "stroke-media-foreground/90" : "stroke-media-foreground/30"}
          />
        );
      })}
      {zoneMarks.map((m) => (
        <g key={m.id}>
          {!full && (
            <text x={m.lx} y={m.ly} textAnchor="middle" dominantBaseline="middle" fontSize={camFs} fontWeight={700}
              className={cn("font-mono", litCameras.has(m.id) ? "fill-media-foreground/95" : "fill-media-foreground/45")}>
              {m.id.replace("Cam-", "C")}
            </text>
          )}
          {persons && (
            // A small person glyph and the headcount in this camera's view.
            <g transform={`translate(${m.hx} ${m.hy})`} className="fill-info">
              <circle cx={full ? -14 : -8} cy={full ? -4 : -2.5} r={full ? 3.5 : 2} />
              <path d={full ? "M -20 4 a 6 5 0 0 1 12 0 z" : "M -11.5 2.5 a 3.5 3 0 0 1 7 0 z"} />
              <text x={full ? -4 : -2.5} y={full ? 4 : 2.5} fontSize={full ? 16 : 9} fontWeight={700} className="fill-info font-mono">{persons[m.id] ?? 0}</text>
            </g>
          )}
        </g>
      ))}

      {poses.map(({ id, pose }) => {
        const on = litCameras.has(id);
        return (
          <g key={id}>
            <path d="M -9 -7 L 11 0 L -9 7 Z" transform={`translate(${px(pose.x)} ${py(pose.y)}) rotate(${(Math.atan2(-pose.dy, pose.dx) * 180) / Math.PI})`}
              className={on ? "fill-media-foreground/95" : "fill-media-foreground/60"} />
            <text x={px(pose.x)} y={py(pose.y) + 24} textAnchor="middle" fontSize={13} fontWeight={on ? 700 : 400}
              className={cn("font-mono", on ? "fill-media-foreground/95" : "fill-media-foreground/60")}>{id}</text>
          </g>
        );
      })}

      {full && (
        <g data-slot="track-map-key">
          {/* Says outright that this is one floor, and gives the scale. */}
          <text x={20} y={30} fontSize={14} fontWeight={700} className="fill-media-foreground/70">One floor · {map.cameraIds.length} camera views</text>
          <line x1={20} x2={20 + scaleM * scale} y1={H - 24} y2={H - 24} strokeWidth={2} className="stroke-media-foreground/60" />
          <line x1={20} x2={20} y1={H - 30} y2={H - 18} strokeWidth={2} className="stroke-media-foreground/60" />
          <line x1={20 + scaleM * scale} x2={20 + scaleM * scale} y1={H - 30} y2={H - 18} strokeWidth={2} className="stroke-media-foreground/60" />
          <text x={28 + scaleM * scale} y={H - 20} fontSize={13} className="fill-media-foreground/60 font-mono">{scaleM} m</text>
        </g>
      )}

      {/* Trails, the selected ones on top. */}
      {[...order].reverse().map((st) => (
        <polyline
          key={`t-${st.track.id}`}
          points={st.trail.map((p) => `${px(p.x)},${py(p.y)}`).join(" ")}
          fill="none"
          strokeWidth={isSel(st) ? (full ? 4 : 2.5) : full ? 2 : 1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={faded(st) ? (full ? "6 6" : "3 3") : undefined}
          className={cn("fill-none", tone(st).stroke)}
          opacity={faded(st) ? 0.3 : 0.85}
        />
      ))}

      {/* Dots, then labels over everything so no label is hidden under a dot. */}
      {[...order].reverse().map((st) => {
        const r = dotR(st);
        const t = r * 2.4;
        const c = tone(st);
        return (
          <g
            key={`d-${st.track.id}`}
            // Positions update every half second — the transform eases between them.
            style={{ transform: `translate(${px(st.pos.x)}px, ${py(st.pos.y)}px)`, transition: "transform 500ms linear" }}
            className={cn(onPick && "cursor-pointer")}
            opacity={faded(st) ? 0.4 : 1}
            onClick={() => onPick?.(st.track.id)}
          >
            {isSel(st) && (
              <>
                <circle r={t} className={cn("animate-pulse stroke-none", c.halo)} />
                {/* Target brackets, so the selection reads even where trails cross. */}
                <path
                  d={`M ${-t} ${-t / 2} V ${-t} H ${-t / 2} M ${t / 2} ${-t} H ${t} V ${-t / 2} M ${t} ${t / 2} V ${t} H ${t / 2} M ${-t / 2} ${t} H ${-t} V ${t / 2}`}
                  fill="none"
                  strokeWidth={full ? 2.5 : 1.5}
                  className="stroke-media-foreground/95"
                />
              </>
            )}
            <circle r={r} strokeWidth={isSel(st) ? (full ? 2.5 : 1.5) : 1.5}
              className={cn(c.fill, isSel(st) ? "stroke-media-foreground/95" : "stroke-media")} />
          </g>
        );
      })}
      {[...order].reverse().map((st) => {
        const box = labels[st.track.id];
        const x = px(st.pos.x);
        const y = py(st.pos.y);
        const sel = isSel(st);
        const c = tone(st);
        // The leader runs to the chip's nearest point.
        const lx = Math.max(box.x, Math.min(x, box.x + box.w));
        const ly = Math.max(box.y, Math.min(y, box.y + box.h));
        return (
          <g key={`l-${st.track.id}`} opacity={faded(st) ? 0.45 : 1} className={cn(onPick && "cursor-pointer")} onClick={() => onPick?.(st.track.id)}>
            {box.far && <line x1={x} y1={y} x2={lx} y2={ly} strokeWidth={1} className={c.chipStroke} />}
            <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={full ? 5 : 3} strokeWidth={1}
              className={sel ? cn(c.selFill, "stroke-media-foreground/95") : cn("fill-media", c.chipStroke)} />
            <text x={box.x + box.w / 2} y={box.y + box.h / 2} textAnchor="middle" dominantBaseline="central" fontSize={fs} fontWeight={700}
              className={cn("font-mono", sel ? c.selText : c.chipText)}>
              {chipText(st)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ── Weapon badges on camera tiles ────────────────────────────────────── */

export function WeaponBadges({
  states,
  pinnedId,
  onPin,
  size = "sm",
}: {
  states: TrackState[];
  pinnedId: string | null;
  onPin: (trackId: string) => void;
  size?: "sm" | "md";
}) {
  if (states.length === 0) return null;
  return (
    <>
      {states.map((st) => {
        const pinned = st.track.id === pinnedId;
        return (
          <Button variant="ghost"
            key={st.track.id}
            type="button"
            title={pinned ? `Clear the highlight on ${st.track.id}` : `Show ${st.track.id} on its Re-ID map`}
            onClick={(e) => {
              e.stopPropagation();
              onPin(st.track.id);
            }}
            className={cn(
              "h-auto", "inline-flex items-center gap-1 rounded-md border font-mono font-bold backdrop-blur-sm transition-colors",
              size === "md" ? "px-2 py-0.5 text-2xs" : "px-1.5 py-px text-3xs",
              pinned
                ? "border-severity-critical bg-severity-critical text-status-foreground"
                : "border-severity-critical/60 bg-scrim/70 text-severity-critical hover:bg-severity-critical hover:text-status-foreground"
            )}
          >
            <Crosshair className={size === "md" ? "size-3" : "size-2.5"} />
            {st.track.id}
            {size === "md" && " in view"}
          </Button>
        );
      })}
    </>
  );
}

/* ── Rail panel ───────────────────────────────────────────────────────── */

export function TrackRow({ st, map, pinned, onPin }: { st: TrackState; map: ReidMap | undefined; pinned: boolean; onPin: () => void }) {
  return (
    <ItemButton variant="plain" data-slot="track-row"
      data-track-key={`weapon:${st.track.id}`}
      type="button"
      onClick={onPin}
      className={cn(
        "text-inherit", "flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors",
        pinned ? "border-severity-critical/50 bg-severity-critical/10" : "border-border bg-background hover:border-primary/40"
      )}
    >
      <Crosshair className={cn("size-4 flex-shrink-0", pinned ? "text-severity-critical" : st.cameraId ? "text-warning" : "text-muted-foreground")} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">
          <span className="font-mono">{st.track.id}</span>
          <span className="font-normal text-muted-foreground"> · {st.track.weapon ?? "Unregistered"}</span>
        </p>
        <p className="truncate text-2xs text-muted-foreground">
          {trackWhere(st)}
          {map ? ` · ${map.name}` : ""}
        </p>
      </div>
      <span className={cn("flex size-6 flex-shrink-0 items-center justify-center rounded", pinned ? "text-severity-critical" : "text-muted-foreground")} aria-hidden>
        {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
      </span>
    </ItemButton>
  );
}

/** A trainee in the Tracking tab's person list: their tag, what they're doing, and the weapon they carry. */
export function PersonTrackRow({ p, now, pinned, onPin }: { p: ReidPerson; now: number; pinned: boolean; onPin: () => void }) {
  const line = activityLine(p, now);
  return (
    <ItemButton variant="plain" data-slot="person-track-row"
      data-track-key={`person:${p.id}`}
      type="button"
      onClick={onPin}
      className={cn(
        "text-inherit", "flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors",
        pinned ? "border-primary/50 bg-primary/10" : "border-border bg-background hover:border-primary/40"
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <TraineeTag trainee={p.trainee} size="sm" />
          {p.weaponTrackId && (
            <span className="inline-flex items-center gap-0.5 font-mono text-2xs font-semibold text-warning">
              <Crosshair className="size-3" />{p.weaponTrackId}
            </span>
          )}
        </div>
        <p className="mt-1 truncate text-2xs text-muted-foreground">
          {line.sentence} · {line.when}
        </p>
      </div>
      <span className={cn("flex size-6 flex-shrink-0 items-center justify-center rounded", pinned ? "text-primary-ink" : "text-muted-foreground")} aria-hidden>
        {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
      </span>
    </ItemButton>
  );
}

export function TrackingPanel({
  maps,
  states,
  shownMap,
  reason,
  heroCameraId,
  pinnedId,
  onPin,
  onPickMap,
  onExpand,
  people = [],
  now = 0,
  pinnedPersonId = null,
  onPinPerson,
}: {
  maps: ReidMap[];
  states: TrackState[];
  shownMap: ReidMap | null;
  reason: string;
  heroCameraId: string;
  pinnedId: string | null;
  onPin: (trackId: string) => void;
  onPickMap: (mapId: string) => void;
  onExpand: () => void;
  /** Re-ID people, listed under the weapons as Active person tracks. */
  people?: ReidPerson[];
  now?: number;
  pinnedPersonId?: string | null;
  onPinPerson?: (personId: string) => void;
}) {
  /* Both lists fold. Picking a weapon or person from elsewhere opens its list so its row can be seen. */
  const [weaponsOpen, setWeaponsOpen] = React.useState(true);
  const [peopleOpen, setPeopleOpen] = React.useState(true);
  const [seenPins, setSeenPins] = React.useState({ weapon: pinnedId, person: pinnedPersonId });
  if (seenPins.weapon !== pinnedId || seenPins.person !== pinnedPersonId) {
    setSeenPins({ weapon: pinnedId, person: pinnedPersonId });
    if (pinnedId && pinnedId !== seenPins.weapon) setWeaponsOpen(true);
    if (pinnedPersonId && pinnedPersonId !== seenPins.person) setPeopleOpen(true);
  }
  const byMap = (id: string) => states.filter((s) => s.mapId === id);
  const onShown = shownMap ? byMap(shownMap.id) : [];
  // The mini map draws only the weapon in focus: the pinned one, else what's in the main camera.
  const matched = onShown.filter((s) => (pinnedId ? s.track.id === pinnedId : s.cameraId === heroCameraId));
  const focus = matched.length || pinnedId ? matched : onShown.slice(0, 1);
  const hiddenCount = onShown.length - focus.length;
  const ordered = [...states].sort(
    (a, b) =>
      Number(b.track.id === pinnedId) - Number(a.track.id === pinnedId) ||
      Number(b.mapId === shownMap?.id) - Number(a.mapId === shownMap?.id) ||
      a.track.id.localeCompare(b.track.id)
  );

  return (
    <div data-slot="tracking-panel" className="flex min-h-0 flex-1 flex-col">
      {/* The mini map comes first and always stays in view. */}
      <div data-slot="tracking-panel-list" className="flex-shrink-0 space-y-2 border-b border-border px-3 py-3">
        <div className="flex items-center gap-1.5">
          <Select value={shownMap?.id ?? ""} onValueChange={onPickMap}>
            <SelectTrigger className="h-8 min-w-0 flex-1 text-xs" aria-label="Re-ID map">
              <SelectValue placeholder="Pick a map" />
            </SelectTrigger>
            <SelectContent>
              {maps.map((m) => {
                const n = byMap(m.id).length;
                return (
                  <SelectItem key={m.id} value={m.id}>
                    <span className="flex items-center gap-2">
                      {mapLabel(m)}
                      <span className={cn("text-2xs", n ? "text-warning" : "text-muted-foreground")}>
                        · {n ? `${n} track${n === 1 ? "" : "s"}` : "idle"}
                      </span>
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" className="size-8" onClick={onExpand} disabled={!shownMap} aria-label="Enlarge map">
            <Maximize2 className="size-3.5" />
          </Button>
        </div>
        <p className="text-2xs text-muted-foreground">{reason}</p>

        {shownMap ? (
          <>
            {/* A plain item, not an icon Button — icon sizes shrink any svg inside to icon size. */}
            <ItemButton variant="plain"
              onClick={onExpand}
              aria-label="Enlarge map"
              className="block w-full overflow-hidden rounded-lg border border-border hover:border-primary/50"
            >
              <TrackMap map={shownMap} states={focus} focusId={pinnedId ?? focus[0]?.track.id ?? null} highlightCameraId={heroCameraId} size="mini" />
            </ItemButton>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-severity-critical" /> last {TRAIL_SEC} s</span>
              <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm border border-media-foreground/95 bg-media-raised" /> camera in view</span>
              {hiddenCount > 0 && (
                <Button variant="link" type="button" onClick={onExpand} className="h-auto p-0 border-0 ml-auto font-semibold text-primary-ink hover:underline">
                  +{hiddenCount} more on this map
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            <MapPinned className="size-4" />
            {heroCameraId ? `${heroCameraId} isn't on a Re-ID map.` : "No Re-ID map yet."} Pick a map above to view one.
          </div>
        )}
      </div>

      {/* Weapon and person tracks scroll together under the map. */}
      <div data-slot="tracking-panel-tracks" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
        <DetSection
          slot="tracking-panel-weapons"
          label="Active weapon tracks"
          count={states.length}
          open={weaponsOpen}
          onOpenChange={setWeaponsOpen}
        >
          {ordered.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
              No weapons are being tracked on any Re-ID map.
            </p>
          ) : (
            ordered.map((st) => (
              <TrackRow
                key={st.track.id}
                st={st}
                map={maps.find((m) => m.id === st.mapId)}
                pinned={st.track.id === pinnedId}
                onPin={() => onPin(st.track.id)}
              />
            ))
          )}
        </DetSection>

        {onPinPerson && (
          <DetSection
            slot="tracking-panel-people"
            label="Active person tracks"
            count={people.length}
            open={peopleOpen}
            onOpenChange={setPeopleOpen}
          >
            {people.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                Nobody is being tracked right now.
              </p>
            ) : (
              [...people]
                .sort((a, b) => Number(b.id === pinnedPersonId) - Number(a.id === pinnedPersonId) || a.trainee.no - b.trainee.no)
                .map((p) => (
                  <PersonTrackRow key={p.id} p={p} now={now} pinned={p.id === pinnedPersonId} onPin={() => onPinPerson(p.id)} />
                ))
            )}
          </DetSection>
        )}
      </div>
    </div>
  );
}

/* ── Enlarged map ─────────────────────────────────────────────────────── */

export function MapExpandModal({
  open,
  map,
  states,
  heroCameraId,
  pinnedId,
  onPin,
  hint = "Click a weapon on the map or in the list to follow it — the main camera switches to wherever it is.",
  persons,
  onClose,
}: {
  open: boolean;
  map: ReidMap | null;
  states: TrackState[];
  heroCameraId: string;
  pinnedId: string | null;
  onPin: (trackId: string) => void;
  /** What clicking a weapon does on the host page. */
  hint?: string;
  /** People in each camera's zone, drawn on the map when given. */
  persons?: Record<string, number>;
  onClose: () => void;
}) {
  if (!map) return null;
  const onMap = states.filter((s) => s.mapId === map.id);
  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="full">
        <ModalHeader
          icon={MapPinned}
          title={mapLabel(map)}
          description={`${map.modelName} · ${map.cameraIds.length} cameras · ${onMap.length} weapon${onMap.length === 1 ? "" : "s"} on this map, trails for the last ${TRAIL_SEC} s`}
        />
        <ModalBody>
          <div data-slot="map-expand-modal-content" className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
            <div data-slot="map-expand-modal-map" className="overflow-hidden rounded-lg border border-border">
              <TrackMap map={map} states={onMap} focusId={pinnedId} highlightCameraId={heroCameraId} size="full" persons={persons} onPick={onPin} />
            </div>
            <div data-slot="map-expand-modal-list" className="space-y-2">
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Weapons on this map</p>
              {onMap.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                  No weapons on this map right now.
                </p>
              ) : (
                onMap.map((st) => (
                  <TrackRow key={st.track.id} st={st} map={map} pinned={st.track.id === pinnedId} onPin={() => onPin(st.track.id)} />
                ))
              )}
              <p className="pt-1 text-2xs text-muted-foreground">{hint}</p>
            </div>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
