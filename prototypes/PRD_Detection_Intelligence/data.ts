/* ──────────────────────────────────────────────────────────────────────────
   PROTOTYPE-ONLY mock data for DIP (Detection Intelligence) "situations".

   A situation is what DIP raises instead of N separate detections: the
   signals it combined, the behaviour that drove the score, and the context
   (where / when) that scaled it. The score is never hard-coded — it is
   computed from the factors below so the breakdown in the drawer always
   adds up to the number on the card.

     score = clamp(round(sum(behaviour points) × product(context multipliers)), 0, 100)

   Alert rule (from the DIP doc): a situation alerts when its score reaches
   ALERT_AT and stays until it falls below CLEAR_BELOW.
   ────────────────────────────────────────────────────────────────────────── */

export const ALERT_AT = 80;
export const CLEAR_BELOW = 50;

export type UseCase = "restricted-breach" | "suspicious-object" | "unauthorised-identity" | "behaviour";

export const USE_CASE_LABEL: Record<UseCase, string> = {
  "restricted-breach": "Restricted-area breach",
  "suspicious-object": "Suspicious object / vehicle",
  "unauthorised-identity": "Unauthorised identity",
  behaviour: "Behaviour",
};

/** Lifecycle derived from the score history — see `lifecycleOf`. */
export type Lifecycle = "rising" | "active" | "cooling" | "watching" | "cleared";

export type SituationStatus = "open" | "escalated" | "dismissed";

/** A behaviour signal (the "what") — adds points to the score. */
export interface BehaviourFactor {
  label: string;
  detail: string;
  points: number;
}

/** A context signal (the "where and when") — scales the score up or down. */
export interface ContextFactor {
  label: string;
  detail: string;
  multiplier: number;
}

export type EntityKind = "person" | "zone" | "object" | "vehicle" | "permission" | "time";

/** A node in the shared object graph (the "ontology") the situation links. */
export interface SituationEntity {
  kind: EntityKind;
  label: string;
  detail: string;
}

/** One raw detection DIP combined. `eventId` links to a real Detection Feed event. */
export interface Signal {
  time: string;
  label: string;
  camera: string;
  model: string;
  eventId?: string;
}

/** What a nearby camera showed when DIP's corroboration agent checked it. */
export type NearbyResult = "confirms" | "no-sighting" | "no-view";

/** One camera next to the situation's area that the corroboration agent checked
    for the same person or vehicle. Not one of the situation's own cameras. */
export interface NearbyCheck {
  camera: string;
  place: string;
  result: NearbyResult;
  detail: string;
}

/**
 * Where DIP expects the tracked subject to go next, from re-ID tracks.
 * PROTOTYPE: needs the CV team's re-ID trajectory model; the values are mock.
 */
export interface Prediction {
  /** Who or what is being tracked ("TRK-4471", "Grey sedan"). */
  subject: string;
  /** The prediction, in a few words ("Likely heading to Door 4"). */
  headline: string;
  likelihood: "likely" | "possible";
  /** Time horizon ("~2 min", "next 30 min"). */
  within: string;
  /** Places along the expected route, current place first. */
  path: string[];
  /** Why DIP expects this. */
  basis: string;
  /** The next most likely outcome, if any. */
  alternative?: string;
  /** Index of the recommended step this prediction informs. */
  step?: number;
}

export interface Situation {
  id: string;
  useCase: UseCase;
  /** One-line headline the operator reads first. */
  title: string;
  /** Plain-English explanation. `null` while the VLM summary is still generating. */
  summary: string | null;
  /** Rule-based fallback shown until the VLM summary exists. */
  ruleSummary: string;
  /** The correlation, written as the parts that matched. */
  rule: { parts: string[]; conclusion: string };
  site: string;
  siteDisplay: string;
  area: string;
  areaDisplay: string;
  cameras: string[];
  date: string;
  dateDisplay: string;
  startedAt: string;
  /** Minutes the situation has been developing. */
  minutes: number;
  status: SituationStatus;
  caseId?: string;
  behaviour: BehaviourFactor[];
  context: ContextFactor[];
  /** Score samples, oldest → newest. The last one equals the computed score. */
  history: { t: string; score: number }[];
  signals: Signal[];
  entities: SituationEntity[];
  /** Suggested next steps for the operator, most urgent first. AI-suggested — the operator decides. */
  recommendation: string[];
  /** The first step in a few words, shown on the card ("Hold Gantry 3 · dispatch to Corridor-E"). */
  nextAction: string;
  /** Set when an operator dismissed it — the feedback DIP learns from. */
  dismissal?: { reason: string; by: string; at: string; notes?: string };
  /** Nearby cameras the corroboration agent checked. */
  nearby: NearbyCheck[];
  /** Where the tracked subject is likely to go next. Absent when nobody is being tracked. */
  prediction?: Prediction;
}

/* ─── Scoring ──────────────────────────────────────────────────────────── */

export function behaviourTotal(s: Pick<Situation, "behaviour">): number {
  return s.behaviour.reduce((sum, f) => sum + f.points, 0);
}

export function contextMultiplier(s: Pick<Situation, "context">): number {
  return s.context.reduce((m, f) => m * f.multiplier, 1);
}

export function scoreOf(s: Pick<Situation, "behaviour" | "context">): number {
  return Math.max(0, Math.min(100, Math.round(behaviourTotal(s) * contextMultiplier(s))));
}

export function peakOf(s: Situation): number {
  return Math.max(...s.history.map((h) => h.score));
}

/**
 * - rising:   at/above ALERT_AT and climbing over the last sample
 * - active:   at/above ALERT_AT
 * - cooling:  alerted earlier (peak ≥ ALERT_AT), now between CLEAR_BELOW and ALERT_AT — stays visible
 * - watching: between CLEAR_BELOW and ALERT_AT but never alerted — no alert raised
 * - cleared:  below CLEAR_BELOW
 */
export function lifecycleOf(s: Situation): Lifecycle {
  const score = scoreOf(s);
  const h = s.history;
  if (score >= ALERT_AT) {
    const prev = h.length > 1 ? h[h.length - 2].score : 0;
    return score > prev ? "rising" : "active";
  }
  if (score >= CLEAR_BELOW) return peakOf(s) >= ALERT_AT ? "cooling" : "watching";
  return "cleared";
}

/** Does the situation need the operator now? (alerting, or cooling down from an alert) */
export function needsAction(s: Situation): boolean {
  const l = lifecycleOf(s);
  return l === "rising" || l === "active" || l === "cooling";
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

/** Builds a score history that ends exactly at the computed score. */
function curve(start: string, stepMin: number, points: number[], s: Pick<Situation, "behaviour" | "context">) {
  const [hh, mm] = start.split(":").map(Number);
  const final = scoreOf(s);
  return [...points, final].map((score, i) => {
    const total = hh * 60 + mm + i * stepMin;
    const t = `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    return { t, score };
  });
}

/* ─── Situations ───────────────────────────────────────────────────────── */

type Draft = Omit<Situation, "history" | "recommendation" | "nextAction" | "nearby" | "prediction"> & { curve: { start: string; step: number; points: number[] } };

/* The first step, short, for the card. */
const NEXT_ACTIONS: Record<string, string> = {
  "SIT-0519-014": "Send a patrol to Loading Bay A · approach from the yard side",
  "SIT-0519-011": "Lock down Armoury-B · alert the armed response team",
  "SIT-0519-012": "Confirm with PER-U-7790's supervisor · send a guard to Server Room 3",
  "SIT-0519-009": "Cordon 50 m around the Main Gate · call the police liaison",
  "SIT-0518-021": "Add the 22:12–22:31 clip to CASE-2026-0142",
  "SIT-0518-018": "Keep watching Parking P1 · patrol if they return",
  "SIT-0519-006": "Remind the Loading Bay A guard of the pat-down SOP",
  "SIT-0519-004": "No action needed · dismiss so DIP learns",
  "SIT-0518-016": "Confirm the night cleaner's shift with facilities",
};

/* Suggested next steps per situation (from the SOP for the use case + what DIP saw). */
const RECOMMENDATIONS: Record<string, string[]> = {
  "SIT-0519-014": [
    "Send the nearest patrol to Loading Bay A. Approach from the yard side, not the roller door.",
    "Cover Door 4 first — DIP expects the subject to head there next.",
    "Don't engage alone — the subject's hands are concealed. Request backup if they don't respond.",
    "Turn on the Loading Bay A floodlights and keep Cam-01 on the video wall.",
    "If they leave, keep tracking TRK-4471 across Cam-02 and the perimeter cameras.",
  ],
  "SIT-0519-011": [
    "Lock down Armoury-B and the adjoining corridor now.",
    "Alert the duty security officer and the armed response team.",
    "Keep Cam-12 on the main wall and save a clip for the case.",
    "Escalate as a new case with severity Critical.",
  ],
  "SIT-0519-012": [
    "Call PER-U-7790's supervisor to confirm whether the visit was approved.",
    "Send a guard to Server Room 3 to check the door and escort them out if it wasn't.",
    "If they've already left, meet them at the Warehouse entrance — DIP expects them there next.",
    "Check the door log for who held the door at 11:47 — likely a tailgate.",
    "If it wasn't approved, escalate and suspend the badge pending review.",
  ],
  "SIT-0519-009": [
    "Cordon 50 m around the holdall at the Main Gate and stop foot traffic.",
    "Don't touch or move the bag. Call the police liaison per the suspicious-item SOP.",
    "Send the partial plate (SLK 4…) from Cam-16 to the police.",
    "Divert vehicles to the secondary gate until the area is cleared.",
  ],
  "SIT-0518-021": [
    "CASE-2026-0142 is open — add the 22:12–22:31 clip to it.",
    "Check crate AST-2207 against the manifest at the next shift change.",
    "Review badge records for anyone on Pier 4 after 20:00.",
  ],
  "SIT-0518-018": [
    "No alert yet — keep watching Parking P1.",
    "If the person comes back, send a patrol to the second row.",
    "Share a still with reception so staff can recognise them.",
  ],
  "SIT-0519-006": [
    "Remind the Loading Bay A guard of the pat-down SOP.",
    "Flag vendor pass V-118 so the driver gets a full check next visit.",
  ],
  "SIT-0519-004": [
    "No action needed — waiting in the lobby is normal at this hour.",
    "Dismiss it so DIP learns this is expected here.",
  ],
  "SIT-0518-016": [
    "Confirm the night cleaner's shift with the facilities team.",
    "Add the cleaner's schedule to Canteen B's operating hours.",
  ],
};

const DRAFTS: Draft[] = [
  {
    id: "SIT-0519-014",
    useCase: "behaviour",
    title: "Subject pacing the loading-bay entrance, hands concealed",
    summary:
      "One person has stayed by the Loading Bay A roller door for 18 minutes, walking the same short loop six times. Both hands have been inside their jacket for the last 9 minutes. The site has been closed since 22:00 and no deliveries are booked until 06:00.",
    ruleSummary: "Loitering 18m + pacing (6 loops) + hands concealed, after hours, staff-only perimeter.",
    rule: { parts: ["Person", "Loading Bay A", "Pacing 18m", "Hands concealed", "After hours"], conclusion: "Developing threat" },
    site: "fedex",
    siteDisplay: "FedEx Changi",
    area: "fedex-loading-bay-a",
    areaDisplay: "Loading Bay A",
    cameras: ["Cam-01", "Cam-02"],
    date: "2026-05-19",
    dateDisplay: "19 May 2026",
    startedAt: "02:54",
    minutes: 18,
    status: "open",
    behaviour: [
      { label: "Time in place", detail: "18 min at the roller door", points: 28 },
      { label: "Pacing", detail: "6 loops over the same 4 m", points: 22 },
      { label: "Hands concealed", detail: "Inside jacket for 9 min", points: 20 },
    ],
    context: [
      { label: "After hours", detail: "03:12 — site closed 22:00–06:00", multiplier: 1.25 },
      { label: "Staff-only perimeter", detail: "Zone type: restricted", multiplier: 1.0 },
    ],
    curve: { start: "02:54", step: 3, points: [12, 24, 38, 55, 71, 79] },
    signals: [
      { time: "02:54", label: "Person detected", camera: "Cam-01", model: "accel-person v3.2" },
      { time: "02:57", label: "Loitering — 3 min", camera: "Cam-01", model: "accel-vms v4.2" },
      { time: "03:05", label: "Pacing pattern — 6 loops", camera: "Cam-02", model: "accel-track v2.1" },
      { time: "03:09", label: "Hands concealed (pose)", camera: "Cam-01", model: "accel-pose v1.4" },
      { time: "03:12", label: "Loitering — 18 min", camera: "Cam-01", model: "accel-vms v4.2" },
    ],
    entities: [
      { kind: "person", label: "Unknown subject", detail: "No face match · tracked as TRK-4471" },
      { kind: "zone", label: "Loading Bay A", detail: "Staff-only perimeter" },
      { kind: "time", label: "After hours", detail: "Site closed 22:00–06:00" },
      { kind: "permission", label: "No access", detail: "No booked delivery or shift" },
    ],
  },
  {
    id: "SIT-0519-011",
    useCase: "restricted-breach",
    title: "Unauthorised person in Armoury-B carrying a rifle",
    summary:
      "A person entered Armoury-B without a badge swipe and is carrying a long gun. Re-ID did not match anyone cleared for this zone. They have been inside for 6 minutes.",
    ruleSummary: "Intrusion + weapon + no clearance in a restricted zone.",
    rule: { parts: ["Person (unauthorised)", "Armoury-B", "Weapon", "No authorisation"], conclusion: "High-risk security breach" },
    site: "sembawang",
    siteDisplay: "Sembawang Naval",
    area: "sembawang-armoury-b",
    areaDisplay: "Armoury-B",
    cameras: ["Cam-12"],
    date: "2026-05-19",
    dateDisplay: "19 May 2026",
    startedAt: "14:21",
    minutes: 6,
    status: "open",
    behaviour: [
      { label: "Weapon visible", detail: "Long gun, 0.93 confidence", points: 40 },
      { label: "No badge swipe", detail: "Door opened without a credential", points: 25 },
      { label: "Time inside", detail: "6 min in the armoury", points: 10 },
    ],
    context: [
      { label: "Restricted zone", detail: "Zone type: armoury", multiplier: 1.25 },
      { label: "Business hours", detail: "14:23 — staffed shift", multiplier: 1.0 },
    ],
    curve: { start: "14:21", step: 1, points: [30, 58, 81, 90, 95] },
    signals: [
      { time: "14:21", label: "Intrusion — door opened", camera: "Cam-12", model: "accel-intrusion v2.0" },
      { time: "14:22", label: "Person — no clearance match", camera: "Cam-12", model: "accel-reid v1.8" },
      { time: "14:23", label: "Asset movement — unauthorised", camera: "Cam-12", model: "accel-vms v4.2", eventId: "EVT-2026-0519-001" },
      { time: "14:23", label: "Weapon detected — rifle", camera: "Cam-12", model: "accel-weapon v1.1" },
    ],
    entities: [
      { kind: "person", label: "Unknown person", detail: "Re-ID: no cleared match" },
      { kind: "zone", label: "Armoury-B", detail: "Restricted · clearance level 3" },
      { kind: "object", label: "Rifle", detail: "Weapon class · 0.93 confidence" },
      { kind: "permission", label: "No authorisation", detail: "No badge swipe at 14:21" },
    ],
  },
  {
    id: "SIT-0519-012",
    useCase: "unauthorised-identity",
    title: "Known employee entered Server Room 3 without clearance",
    summary: null,
    ruleSummary: "Face match PER-U-7790 (warehouse staff) + Server Room 3 + access list excludes this zone + door held open.",
    rule: { parts: ["Identity PER-U-7790", "Server Room 3", "Access not permitted"], conclusion: "Potential unauthorised activity" },
    site: "fedex",
    siteDisplay: "FedEx Changi",
    area: "fedex-server-room-3",
    areaDisplay: "Server Room 3",
    cameras: ["Cam-04"],
    date: "2026-05-19",
    dateDisplay: "19 May 2026",
    startedAt: "11:46",
    minutes: 4,
    status: "open",
    behaviour: [
      { label: "Identity not permitted", detail: "PER-U-7790's access list excludes this room", points: 35 },
      { label: "Door held open", detail: "12 s — likely tailgate", points: 13 },
      { label: "Time inside", detail: "4 min 12 s", points: 15 },
    ],
    context: [
      { label: "Restricted zone", detail: "Zone type: server room", multiplier: 1.3 },
      { label: "Business hours", detail: "11:47 — staffed shift", multiplier: 1.0 },
    ],
    curve: { start: "11:46", step: 1, points: [36, 61, 74] },
    signals: [
      { time: "11:46", label: "Face match — PER-U-7790", camera: "Cam-04", model: "accel-fr v2.3" },
      { time: "11:47", label: "Restricted zone entry", camera: "Cam-04", model: "accel-vms v4.2", eventId: "EVT-2026-0519-002" },
      { time: "11:47", label: "Door held open — 12 s", camera: "Cam-04", model: "accel-intrusion v2.0" },
    ],
    entities: [
      { kind: "person", label: "PER-U-7790", detail: "Warehouse staff · face match 0.91" },
      { kind: "zone", label: "Server Room 3", detail: "Restricted · IT only" },
      { kind: "permission", label: "Not on access list", detail: "Allowed: Warehouse, Canteen B" },
    ],
  },
  {
    id: "SIT-0519-009",
    useCase: "suspicious-object",
    title: "Bag left at the main gate after the owner drove off",
    summary:
      "A grey sedan stopped at the Main Gate at 08:41. The driver carried a black holdall to the barrier, set it down at 08:44 and drove off at 08:47. The bag has been unattended for 10 minutes.",
    ruleSummary: "Vehicle + person + baggage dropped + owner left the scene, unattended 10m.",
    rule: { parts: ["Vehicle", "Person", "Baggage", "Owner left", "10 min"], conclusion: "Potential suspicious package" },
    site: "fedex",
    siteDisplay: "FedEx Changi",
    area: "fedex-main-gate",
    areaDisplay: "Main Gate",
    cameras: ["Cam-15", "Cam-16"],
    date: "2026-05-19",
    dateDisplay: "19 May 2026",
    startedAt: "08:41",
    minutes: 14,
    status: "open",
    behaviour: [
      { label: "Owner left the scene", detail: "Drove off 3 min after setting it down", points: 35 },
      { label: "Unattended", detail: "10 min, nobody within 5 m", points: 25 },
      { label: "Vehicle departed", detail: "Grey sedan, plate partly read", points: 20 },
    ],
    context: [
      { label: "Site entrance", detail: "Zone type: gate", multiplier: 1.05 },
    ],
    curve: { start: "08:43", step: 3, points: [20, 46, 68, 85, 86] },
    signals: [
      { time: "08:41", label: "Vehicle stopped", camera: "Cam-16", model: "accel-vehicle v2.0" },
      { time: "08:42", label: "Person exits with bag", camera: "Cam-15", model: "accel-track v2.1" },
      { time: "08:44", label: "Object set down", camera: "Cam-15", model: "accel-object v1.6" },
      { time: "08:47", label: "Vehicle departed", camera: "Cam-16", model: "accel-vehicle v2.0" },
      { time: "08:55", label: "Unattended object", camera: "Cam-15", model: "accel-vms v4.2", eventId: "EVT-2026-0519-005" },
    ],
    entities: [
      { kind: "vehicle", label: "Grey sedan", detail: "Plate SLK 4…  (partial)" },
      { kind: "person", label: "Driver", detail: "Tracked TRK-3920 · left in vehicle" },
      { kind: "object", label: "Black holdall", detail: "Unattended 10 min" },
      { kind: "zone", label: "Main Gate", detail: "Site entrance" },
    ],
  },
  {
    id: "SIT-0518-021",
    useCase: "restricted-breach",
    title: "Crate moved off Pier 4 after hours by an unbadged worker",
    summary:
      "A worker without a visible badge moved a tagged crate off Pier 4 at 22:17, outside the loading window. Activity stopped at 22:31 and a patrol has since checked the pier.",
    ruleSummary: "Asset movement + after hours + no badge.",
    rule: { parts: ["Person (no badge)", "Pier 4", "Tagged asset", "After hours"], conclusion: "High-risk security breach" },
    site: "sembawang",
    siteDisplay: "Sembawang Naval",
    area: "sembawang-pier-4",
    areaDisplay: "Pier 4",
    cameras: ["Cam-22"],
    date: "2026-05-18",
    dateDisplay: "18 May 2026",
    startedAt: "22:12",
    minutes: 41,
    status: "escalated",
    caseId: "CASE-2026-0142",
    behaviour: [
      { label: "Tagged asset moved", detail: "Crate AST-2207 left its bay", points: 30 },
      { label: "No badge", detail: "None visible on 3 cameras", points: 15 },
      { label: "Activity", detail: "Stopped 22:31 · patrol on site", points: 6 },
    ],
    context: [
      { label: "After hours", detail: "22:17 — loading window ends 20:00", multiplier: 1.25 },
    ],
    curve: { start: "22:12", step: 5, points: [40, 72, 89, 86, 78, 70, 66] },
    signals: [
      { time: "22:12", label: "Person detected", camera: "Cam-22", model: "accel-person v3.2" },
      { time: "22:17", label: "Asset movement — after hours", camera: "Cam-22", model: "accel-vms v4.2", eventId: "EVT-2026-0518-007" },
      { time: "22:31", label: "Activity stopped", camera: "Cam-22", model: "accel-track v2.1" },
    ],
    entities: [
      { kind: "person", label: "Worker", detail: "No badge visible" },
      { kind: "object", label: "Crate AST-2207", detail: "Tagged asset" },
      { kind: "zone", label: "Pier 4", detail: "Restricted after 20:00" },
      { kind: "time", label: "After hours", detail: "Loading window 06:00–20:00" },
    ],
  },
  {
    id: "SIT-0518-018",
    useCase: "behaviour",
    title: "Person trying car doors in Parking P1",
    summary:
      "One person walked the second row of Parking P1 and touched the handles of four cars in 5 minutes. They left on foot through the east exit.",
    ruleSummary: "Unauthorised presence + repeated contact with vehicles.",
    rule: { parts: ["Person", "Parking P1", "4 vehicles touched"], conclusion: "Watching — below alert threshold" },
    site: "astra",
    siteDisplay: "Astra HQ",
    area: "astra-parking-p1",
    areaDisplay: "Parking P1",
    cameras: ["Cam-03"],
    date: "2026-05-18",
    dateDisplay: "18 May 2026",
    startedAt: "16:30",
    minutes: 5,
    status: "open",
    behaviour: [
      { label: "Repeated vehicle contact", detail: "4 door handles in 5 min", points: 40 },
      { label: "Unauthorised presence", detail: "No staff pass detected", points: 20 },
    ],
    context: [
      { label: "Business hours", detail: "16:33 — car park busy", multiplier: 0.9 },
      { label: "Staff car park", detail: "Zone type: semi-restricted", multiplier: 1.15 },
    ],
    curve: { start: "16:30", step: 1, points: [18, 34, 50, 59] },
    signals: [
      { time: "16:30", label: "Person detected", camera: "Cam-03", model: "accel-person v3.2" },
      { time: "16:33", label: "Unauthorised presence", camera: "Cam-03", model: "accel-vms v4.2", eventId: "EVT-2026-0518-008" },
    ],
    entities: [
      { kind: "person", label: "Unknown person", detail: "Left via east exit" },
      { kind: "zone", label: "Parking P1", detail: "Staff car park" },
    ],
  },
  {
    id: "SIT-0519-006",
    useCase: "behaviour",
    title: "Driver skipped the pat-down at Loading Bay A",
    summary:
      "A delivery driver walked past the pat-down point at Loading Bay A and returned to the truck 40 seconds later. The guard on duty was 6 m away.",
    ruleSummary: "Compliance breach (pat-down SOP) during a staffed shift.",
    rule: { parts: ["Person", "Loading Bay A", "Pat-down skipped"], conclusion: "Watching — below alert threshold" },
    site: "fedex",
    siteDisplay: "FedEx Changi",
    area: "fedex-loading-bay-a",
    areaDisplay: "Loading Bay A",
    cameras: ["Cam-01"],
    date: "2026-05-19",
    dateDisplay: "19 May 2026",
    startedAt: "10:18",
    minutes: 2,
    status: "open",
    behaviour: [
      { label: "SOP skipped", detail: "Pat-down point bypassed", points: 45 },
      { label: "Short visit", detail: "Back at the truck in 40 s", points: 10 },
    ],
    context: [
      { label: "Staffed shift", detail: "Guard 6 m away", multiplier: 0.95 },
    ],
    curve: { start: "10:17", step: 1, points: [22, 48] },
    signals: [
      { time: "10:18", label: "Compliance breach — pat-down SOP", camera: "Cam-01", model: "accel-vms v4.2", eventId: "EVT-2026-0519-003" },
    ],
    entities: [
      { kind: "person", label: "Delivery driver", detail: "Vendor pass V-118" },
      { kind: "zone", label: "Loading Bay A", detail: "Pat-down required" },
    ],
  },
  {
    id: "SIT-0519-004",
    useCase: "behaviour",
    title: "Visitor waiting in the HQ lobby",
    summary:
      "A visitor sat near the lobby entrance for 12 minutes during the morning rush, then signed in at reception. Lingering here at this hour is normal.",
    ruleSummary: "Loitering 12m in a busy public lobby, business hours.",
    rule: { parts: ["Person", "HQ Lobby", "Loitering 12m"], conclusion: "Cleared — normal for time and place" },
    site: "astra",
    siteDisplay: "Astra HQ",
    area: "astra-hq-lobby",
    areaDisplay: "HQ Lobby",
    cameras: ["Cam-08"],
    date: "2026-05-19",
    dateDisplay: "19 May 2026",
    startedAt: "09:30",
    minutes: 12,
    status: "open",
    behaviour: [
      { label: "Time in place", detail: "12 min near the entrance", points: 30 },
      { label: "Repeated glances", detail: "Watched the turnstiles", points: 10 },
    ],
    context: [
      { label: "Business hours", detail: "09:42 — morning rush", multiplier: 0.6 },
      { label: "Public lobby", detail: "Zone type: public", multiplier: 0.8 },
    ],
    curve: { start: "09:30", step: 3, points: [10, 21, 30, 24] },
    signals: [
      { time: "09:42", label: "Loitering", camera: "Cam-08", model: "accel-vms v4.2", eventId: "EVT-2026-0519-004" },
    ],
    entities: [
      { kind: "person", label: "Visitor", detail: "Signed in at 09:44" },
      { kind: "zone", label: "HQ Lobby", detail: "Public" },
      { kind: "time", label: "Business hours", detail: "Morning rush" },
    ],
  },
];

/* Already dismissed by an operator — seeds the Dismissed view. */
DRAFTS.push({
  id: "SIT-0518-016",
  useCase: "behaviour",
  title: "Person moving between tables in Canteen B after closing",
  summary:
    "One person walked between the tables in Canteen B for 25 minutes after it closed at 22:00, stopping at each one. They carried a bucket and left through the kitchen door.",
  ruleSummary: "Loitering 25m + repeated stops, after hours.",
  rule: { parts: ["Person", "Canteen B", "25 min", "After hours"], conclusion: "Developing threat" },
  site: "fedex",
  siteDisplay: "FedEx Changi",
  area: "fedex-canteen-b",
  areaDisplay: "Canteen B",
  cameras: ["Cam-11"],
  date: "2026-05-18",
  dateDisplay: "18 May 2026",
  startedAt: "23:15",
  minutes: 25,
  status: "dismissed",
  dismissal: {
    reason: "Authorised person",
    by: "Kelvin Tan",
    at: "19 May 2026, 00:02",
    notes: "Night cleaner — works 23:00–01:00 on weekdays.",
  },
  behaviour: [
    { label: "Time in place", detail: "25 min in the canteen", points: 30 },
    { label: "Repeated stops", detail: "Stopped at 14 tables", points: 22 },
    { label: "Carrying an object", detail: "Bucket, 0.71 confidence", points: 12 },
  ],
  context: [{ label: "After hours", detail: "23:15 — canteen closed 22:00", multiplier: 1.25 }],
  curve: { start: "23:15", step: 5, points: [18, 40, 61, 74, 79] },
  signals: [
    { time: "23:15", label: "Person detected", camera: "Cam-11", model: "accel-person v3.2" },
    { time: "23:25", label: "Loitering — 10 min", camera: "Cam-11", model: "accel-vms v4.2" },
    { time: "23:40", label: "Loitering — 25 min", camera: "Cam-11", model: "accel-vms v4.2" },
  ],
  entities: [
    { kind: "person", label: "Night cleaner", detail: "Contractor pass C-207" },
    { kind: "zone", label: "Canteen B", detail: "Closed 22:00–06:00" },
  ],
});

/* Nearby cameras the corroboration agent checked, per situation. */
const NEARBY: Record<string, NearbyCheck[]> = {
  "SIT-0519-014": [
    { camera: "Cam-03", place: "Yard fence", result: "confirms", detail: "TRK-4471 walked the fence line at 02:49, 5 min before Cam-01 saw them" },
    { camera: "Cam-05", place: "Door 4 corridor", result: "no-sighting", detail: "Nobody in view since 02:30" },
    { camera: "Cam-06", place: "Yard gate", result: "no-view", detail: "Floodlight off — too dark to see" },
  ],
  "SIT-0519-011": [
    { camera: "Cam-13", place: "Corridor-E", result: "confirms", detail: "Same person (re-ID match) walked Corridor-E at 14:20 carrying a long case" },
    { camera: "Cam-14", place: "Armoury-B east exit", result: "no-sighting", detail: "Nobody has left by the east exit" },
  ],
  "SIT-0519-012": [
    { camera: "Cam-09", place: "IT corridor", result: "confirms", detail: "PER-U-7790 followed an IT staff member through the door at 11:46" },
    { camera: "Cam-10", place: "Server Room 3 rear", result: "no-sighting", detail: "Nobody at the rear door" },
  ],
  "SIT-0519-009": [
    { camera: "Cam-17", place: "Airport Blvd exit", result: "confirms", detail: "Grey sedan, same partial plate, left eastbound at 08:48" },
    { camera: "Cam-18", place: "Gatehouse", result: "no-view", detail: "Offline since 07:10" },
  ],
  "SIT-0518-021": [
    { camera: "Cam-23", place: "Pier 4 north", result: "confirms", detail: "Worker pushing crate AST-2207 at 22:19" },
    { camera: "Cam-24", place: "Warehouse 2 door", result: "no-sighting", detail: "Crate not seen entering Warehouse 2" },
  ],
  "SIT-0518-018": [
    { camera: "Cam-05", place: "Parking P1 east exit", result: "confirms", detail: "Same person left on foot at 16:36" },
    { camera: "Cam-06", place: "Parking P1 first row", result: "no-sighting", detail: "No contact with other cars" },
  ],
  "SIT-0519-006": [
    { camera: "Cam-02", place: "Loading Bay A dock", result: "no-view", detail: "The truck blocks the view of the pat-down point" },
  ],
  "SIT-0519-004": [
    { camera: "Cam-09", place: "Reception", result: "confirms", detail: "Visitor signed in at the desk at 09:44" },
  ],
  "SIT-0518-016": [
    { camera: "Cam-12", place: "Canteen B kitchen door", result: "confirms", detail: "Left through the kitchen door at 23:41" },
  ],
};

/* Where the tracked subject is likely to go next (re-ID tracks). Situations
   with nobody being tracked have none. */
const PREDICTIONS: Record<string, Prediction> = {
  "SIT-0519-014": {
    subject: "TRK-4471",
    headline: "Likely heading to Door 4",
    likelihood: "likely",
    within: "~2 min",
    path: ["Loading Bay A", "Yard (Cam-02)", "Door 4 · badge-only"],
    basis: "Each of the last 3 loops ended nearer the yard, and Door 4 is the closest way in from there.",
    alternative: "Less likely: leaves through the yard gate.",
    step: 1,
  },
  "SIT-0519-011": {
    subject: "Unknown person",
    headline: "Likely leaving by the east exit into Corridor-E",
    likelihood: "likely",
    within: "~1 min",
    path: ["Armoury-B", "East exit", "Corridor-E (Cam-13)"],
    basis: "They came in from Corridor-E and have turned towards the east exit twice.",
    alternative: "Less likely: stays inside Armoury-B.",
    step: 0,
  },
  "SIT-0519-012": {
    subject: "PER-U-7790",
    headline: "Likely heading back to the Warehouse",
    likelihood: "likely",
    within: "~3 min",
    path: ["Server Room 3", "IT corridor (Cam-09)", "Warehouse"],
    basis: "PER-U-7790's usual route this week runs IT corridor → Warehouse.",
    alternative: "Less likely: stays at the rack row.",
    step: 2,
  },
  "SIT-0519-009": {
    subject: "Grey sedan",
    headline: "Driver unlikely to come back for the bag",
    likelihood: "likely",
    within: "next 30 min",
    path: ["Main Gate", "Airport Blvd exit (Cam-17)", "Eastbound"],
    basis: "The sedan left eastbound at 08:48 and hasn't been seen on any site camera since.",
    alternative: "Possible: returns through the secondary gate.",
    step: 2,
  },
  "SIT-0518-018": {
    subject: "Unknown person",
    headline: "Possibly back in Parking P1 around 16:30 tomorrow",
    likelihood: "possible",
    within: "next 24 h",
    path: ["East exit", "Parking P1 · second row"],
    basis: "Re-ID matched the same person in Parking P1 at about 16:30 on 2 other days this week.",
    step: 1,
  },
};

export const SITUATIONS: Situation[] = DRAFTS.map(({ curve: c, ...s }) => ({
  ...s,
  history: curve(c.start, c.step, c.points, s),
  recommendation: RECOMMENDATIONS[s.id] ?? [],
  nextAction: NEXT_ACTIONS[s.id] ?? RECOMMENDATIONS[s.id]?.[0] ?? "",
  nearby: NEARBY[s.id] ?? [],
  prediction: PREDICTIONS[s.id],
}));

export const SITE_OPTIONS = Array.from(new Map(SITUATIONS.map((s) => [s.site, s.siteDisplay])).entries()).map(
  ([value, label]) => ({ value, label })
);

export const USE_CASE_OPTIONS = (Object.keys(USE_CASE_LABEL) as UseCase[]).map((value) => ({
  value,
  label: USE_CASE_LABEL[value],
}));
