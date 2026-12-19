import type { ReidMap } from "./reidMaps";
import { nextCamera, type TrackState } from "./weaponTracks";

/* Re-ID people and weapon links — prototype simulation for the Detections tab.

   People: everyone Re-ID holds an identity for, shown as "Trainee 01", "Trainee
   02"… Anyone carrying a tracked weapon walks with it (their cameras are the
   weapon's route); a few unarmed trainees step between their cameras on the
   clock. Weapon association: which trainee each tracked weapon is tied to, and
   the cameras it has moved through. Weapon unattended: weapons seen on the
   floor with nobody holding them. Everything is a function of the clock and
   the track states, so every view agrees. */

/** A Re-ID identity as people see it: a number that never changes in the session. */
export interface Trainee {
  no: number;
  /** "Trainee 01". */
  label: string;
}

export type PersonStatus = "locked" | "searching";

/** What a trainee is doing now — each reads as a plain sentence in the card. */
export type Activity = "walking" | "standing" | "sitting" | "bending" | "entered-zone" | "between-cameras";

export interface ReidPerson {
  /** Internal Re-ID identity key. */
  id: string;
  trainee: Trainee;
  status: PersonStatus;
  /** The camera they're in now, or were last seen in. */
  cameraId: string | null;
  /** Every camera this identity has been matched in, oldest first. */
  cameras: string[];
  activity: Activity;
  /** When the current activity started — Unix ms. */
  activitySince: number;
  /** The weapon track they carry, if any. */
  weaponTrackId: string | null;
  mapId: string;
}

export interface WeaponAssociation {
  trackId: string;
  weapon: string | null;
  trainee: Trainee;
  /** Every camera the weapon has been seen in, oldest first, ending at the one it's in now (or last). */
  cameras: string[];
  at: string | null;
  /** The camera it's heading to — the next on its route. */
  to: string | null;
  inView: boolean;
  /** How sure Re-ID is that this trainee holds this weapon, 0–100. */
  confidence: number;
  sinceSec: number;
}

export type UnattendedStatus = "unattended" | "within-reach";

export interface UnattendedWeapon {
  id: string;
  weapon: string | null;
  status: UnattendedStatus;
  /** The camera that sees it on the floor now. */
  cameraId: string;
  /** Cameras it was last carried through before it was put down, in order. */
  lastKnown: string[];
  /** Who carried it last, if Re-ID saw them. */
  lastCarrier: Trainee | null;
  /** When it was first seen lying still — Unix ms. */
  detectedAt: number;
  mapId: string;
}

/** A 32-bit string hash — kept in 32 bits each step so the low bits stay well mixed. */
const seedOf = (s: string) => s.split("").reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0, 7);

/* Trainee numbers are handed out the first time an identity is seen and kept
   for the session, so a trainee keeps their number (and colour) everywhere. */
const traineeNos = new Map<string, number>();
export function traineeFor(identity: string): Trainee {
  let no = traineeNos.get(identity);
  if (no === undefined) {
    no = traineeNos.size + 1;
    traineeNos.set(identity, no);
  }
  return { no, label: `Trainee ${String(no).padStart(2, "0")}` };
}

/** The identity carrying a weapon track — its registered holder, else whoever was seen with it. */
const carrierKey = (st: TrackState) => (st.track.holder ? `holder:${st.track.holder}` : `carrier:${st.track.id}`);

const ACTIVITIES: Activity[] = ["walking", "standing", "walking", "sitting", "bending", "entered-zone"];
/* Each trainee changes activity on their own rhythm (10–20 s) and phase, so
   the list doesn't all change at once. */
const rhythm = (key: string) => ({ period: 10 + (seedOf(key) % 11), phase: (seedOf(key) % 97) / 97 });
const activitySlot = (key: string, nowSec: number) => {
  const { period, phase } = rhythm(key);
  return Math.floor(nowSec / period + phase);
};
const activityAt = (key: string, nowSec: number) => ACTIVITIES[seedOf(`${key}:${activitySlot(key, nowSec)}`) % ACTIVITIES.length];
const activitySince = (key: string, nowSec: number) => {
  const { period, phase } = rhythm(key);
  return (activitySlot(key, nowSec) - phase) * period * 1000;
};

/** The route walked so far, oldest first, ending at the current camera — every camera Re-ID has linked. */
function continuity(route: string[], at: string | null): string[] {
  const i = at ? route.indexOf(at) : -1;
  // Seen in a camera off its usual route (zones overlap): the route, then that camera.
  if (i < 0) return at ? [...route.filter((c) => c !== at), at] : route.slice(0, 1);
  return [...route.slice(i + 1), ...route.slice(0, i + 1)];
}

/* Unarmed trainees, each with the cameras they step between. Re-ID follows a
   person across maps and floors, so a route can run through several maps. */
const UNARMED: { key: string; route: string[] }[] = [
  { key: "walker:1", route: ["Cam-31", "Cam-33", "Cam-35", "Cam-01", "Cam-22", "Cam-18"] },
  { key: "walker:2", route: ["Cam-18"] },
  { key: "walker:3", route: ["Cam-41", "Cam-43", "Cam-07", "Cam-04"] },
  { key: "walker:4", route: ["Cam-12", "Cam-09"] },
  { key: "walker:5", route: ["Cam-35"] },
];

export function reidPeople(maps: ReidMap[], states: TrackState[], nowSec: number): ReidPerson[] {
  // Weapon carriers first, in track order, so W-01's carrier is Trainee 01.
  const armed: ReidPerson[] = [...states]
    .sort((a, b) => a.track.id.localeCompare(b.track.id))
    .map((st) => {
      const at = st.cameraId ?? st.lastCameraId;
      const key = carrierKey(st);
      return {
        id: key,
        trainee: traineeFor(key),
        status: st.cameraId ? "locked" : "searching",
        cameraId: at,
        cameras: continuity(st.track.route, at),
        activity: st.cameraId ? activityAt(key, nowSec) : "between-cameras",
        activitySince: st.cameraId ? activitySince(key, nowSec) : (nowSec - st.sinceSec) * 1000,
        weaponTrackId: st.track.id,
        mapId: st.mapId,
      };
    });
  const onAnyMap = new Set(maps.flatMap((m) => m.cameraIds));
  const unarmed: ReidPerson[] = UNARMED.flatMap((p) => {
    const route = p.route.filter((c) => onAnyMap.has(c));
    if (route.length === 0) return [];
    // Starts part-way along the route and moves on a camera every 40 s.
    const step = Math.floor(nowSec / 40 + (seedOf(p.key) % 7)) % route.length;
    const at = route[step];
    return [{
      id: p.key,
      trainee: traineeFor(p.key),
      status: "locked" as const,
      cameraId: at,
      cameras: continuity(route, at),
      activity: activityAt(p.key, nowSec),
      activitySince: activitySince(p.key, nowSec),
      weaponTrackId: null,
      mapId: maps.find((m) => m.cameraIds.includes(at))?.id ?? "",
    }];
  });
  return [...armed, ...unarmed];
}

export function weaponAssociations(states: TrackState[]): WeaponAssociation[] {
  return [...states]
    .sort((a, b) => a.track.id.localeCompare(b.track.id))
    .map((st) => {
      const at = st.cameraId ?? st.lastCameraId;
      return {
        trackId: st.track.id,
        weapon: st.track.weapon,
        trainee: traineeFor(carrierKey(st)),
        cameras: continuity(st.track.route, at),
        at,
        to: nextCamera(st),
        inView: !!st.cameraId,
        // Registered weapons are matched to their holder's identity; unregistered ones only by sight.
        confidence: (st.track.holder ? 92 : 78) + (seedOf(st.track.id) % 7),
        sinceSec: st.sinceSec,
      };
    });
}

/** When the page opened — unattended weapons are "first seen" a while before it. */
const OPENED = Date.now();

const UNATTENDED_SEED: (Omit<UnattendedWeapon, "status" | "detectedAt" | "lastCarrier"> & { agoSec: number; carrierKey: string | null })[] = [
  { id: "UW-01", weapon: "SAR21 #A-0409", cameraId: "Cam-12", lastKnown: ["Cam-12", "Cam-09", "Cam-12"], carrierKey: "walker:4", agoSec: 96, mapId: "map-armoury" },
  { id: "UW-02", weapon: null, cameraId: "Cam-07", lastKnown: ["Cam-07", "Cam-04", "Cam-07", "Cam-04", "Cam-07"], carrierKey: null, agoSec: 312, mapId: "map-loading" },
];

export function unattendedWeapons(maps: ReidMap[], nowSec: number): UnattendedWeapon[] {
  return UNATTENDED_SEED.filter((u) => maps.some((m) => m.id === u.mapId && m.cameraIds.includes(u.cameraId))).map(({ agoSec, carrierKey: key, ...u }) => ({
    ...u,
    lastCarrier: key ? traineeFor(key) : null,
    // Someone walks within reach of it now and then — that's the more urgent state.
    status: Math.sin(nowSec / 20 + seedOf(u.id)) > 0.2 ? "within-reach" : "unattended",
    detectedAt: OPENED - agoSec * 1000,
  }));
}
