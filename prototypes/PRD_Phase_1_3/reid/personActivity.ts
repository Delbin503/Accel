import { Armchair, ChevronsDown, Footprints, LogIn, PersonStanding, ScanSearch, type LucideIcon } from "lucide-react";
import type { Activity, ReidPerson } from "./reidPeople";

/* How a trainee's latest status reads — shared by the Detections and Tracking tabs. */

export const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour12: false });
export const fmtSec = (s: number) =>
  s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;

/** What each activity reads as, its icon, and how the status line is coloured. */
const ACTIVITY_COPY: Record<Activity, { icon: LucideIcon; text: (cam: string) => string; short: string; tone: "plain" | "info" | "warning" }> = {
  walking: { icon: Footprints, text: (c) => `Walking in ${c}`, short: "Walking", tone: "plain" },
  standing: { icon: PersonStanding, text: (c) => `Standing in ${c}`, short: "Standing", tone: "plain" },
  sitting: { icon: Armchair, text: (c) => `Sitting in ${c}`, short: "Sitting", tone: "plain" },
  bending: { icon: ChevronsDown, text: (c) => `Bending down in ${c}`, short: "Bending down", tone: "plain" },
  "entered-zone": { icon: LogIn, text: (c) => `Entered restricted zone · ${c}`, short: "Entered restricted zone", tone: "info" },
  "between-cameras": { icon: ScanSearch, text: (c) => `Out of view · last in ${c}`, short: "Out of view", tone: "warning" },
};

/** The latest status as one plain sentence, with how long it has lasted. */
export function activityLine(p: ReidPerson, now: number) {
  const copy = ACTIVITY_COPY[p.activity];
  const forSec = Math.max(0, (now - p.activitySince) / 1000);
  return {
    ...copy,
    sentence: copy.text(p.cameraId ?? "—"),
    when: p.activity === "entered-zone" ? clock(p.activitySince) : p.activity === "between-cameras" ? `${fmtSec(forSec)} ago` : `for ${fmtSec(forSec)}`,
  };
}

