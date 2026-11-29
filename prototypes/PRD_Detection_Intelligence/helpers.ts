import { MOCK_EVENTS } from "@/mocks/detectionFeed";
import { eventImage } from "@/mocks/detectionImages";
import type { DetectionEvent, Severity } from "@/types/detection";
import { ALERT_AT, CLEAR_BELOW, scoreOf, type Situation } from "./data";

/** Severity, on the Detection Feed's scale: Critical (80+), Medium (50–79), Low (below 50). */
export function severityOf(s: Pick<Situation, "behaviour" | "context">): Severity {
  const score = scoreOf(s);
  return score >= ALERT_AT ? "critical" : score >= CLEAR_BELOW ? "medium" : "low";
}

export const SEVERITY_LABEL: Record<Severity, string> = { critical: "Critical", medium: "Medium", low: "Low" };

/** The first captured frame among the situation's signals, if any. */
export function keyFrame(situation: Situation): string | undefined {
  for (const s of situation.signals) {
    const img = s.eventId ? eventImage(s.eventId) : undefined;
    if (img) return img;
  }
  return undefined;
}

/* ─── Signals as detection events ──────────────────────────────────────── */

function signalSeverity(label: string): DetectionEvent["severity"] {
  if (/weapon|intrusion|no clearance|concealed|not permitted/i.test(label)) return "critical";
  if (/person detected|vehicle stopped|activity stopped|exits/i.test(label)) return "low";
  return "medium";
}

/**
 * Every signal in a situation as a DetectionEvent, so the drawer can show it
 * as a Detection Feed card and open it in the Phase 1 EventDrawer.
 * Signals linked to a real event use it. The rest are built from it (or the
 * first mock event); one on the same camera as a real event reuses that
 * event's frame (`-c9NN` ids map to the same image, as in the Phase 1 clones).
 */
export function signalEvents(s: Situation): DetectionEvent[] {
  const real = (id?: string) => (id ? MOCK_EVENTS.find((e) => e.id === id) : undefined);
  const firstReal = s.signals.map((sig) => real(sig.eventId)).find(Boolean);
  const base = firstReal ?? MOCK_EVENTS.find((e) => e.site === s.site) ?? MOCK_EVENTS[0];

  return s.signals.map((sig, i) => {
    const linked = real(sig.eventId);
    if (linked) return linked;
    const sameCamera = s.signals.find((o) => o.eventId && o.camera === sig.camera && eventImage(o.eventId));
    const vehicle = /vehicle/i.test(sig.label);
    return {
      ...base,
      id: sameCamera?.eventId ? `${sameCamera.eventId}-c${900 + i}` : `${s.id}-D${i + 1}`,
      status: "pending",
      severity: signalSeverity(sig.label),
      typeLabel: sig.label,
      model: sig.model,
      summary: `Seen at [[${s.areaDisplay}]] on **${sig.camera}** at **${sig.time}** — one of ${s.signals.length} detections combined into [[${s.id}]].`,
      vlmReasoning: `Contributing detection for ${s.id} — ${s.title}. ${sig.label} seen on ${sig.camera} at ${sig.time}.`,
      site: s.site,
      siteDisplay: s.siteDisplay,
      area: s.area,
      areaDisplay: s.areaDisplay,
      camera: sig.camera,
      time: `${sig.time}:00`,
      date: s.date,
      dateDisplay: s.dateDisplay,
      caseId: undefined,
      assetId: undefined,
      personId: undefined,
      vehicleId: undefined,
      bboxes: [
        vehicle
          ? { top: "38%", left: "28%", width: "40%", height: "34%", label: "vehicle", variant: "vehicle" }
          : { top: "20%", left: "42%", width: "16%", height: "62%", label: "person", variant: "person" },
      ],
    };
  });
}

/** The Phase 1 Escalate / Link modals take a DetectionEvent. Build one that
    describes the situation, starting from its first linked real event. */
export function asEvent(s: Situation): DetectionEvent {
  const linked = s.signals.find((sig) => sig.eventId)?.eventId;
  const base = MOCK_EVENTS.find((e) => e.id === linked) ?? MOCK_EVENTS[0];
  return {
    ...base,
    id: s.id,
    status: "pending",
    severity: severityOf(s),
    typeLabel: s.title,
    summary: s.summary ?? s.ruleSummary,
    site: s.site,
    siteDisplay: s.siteDisplay,
    area: s.area,
    areaDisplay: s.areaDisplay,
    camera: s.cameras[0],
    time: s.startedAt,
    date: s.date,
    dateDisplay: s.dateDisplay,
    caseId: s.caseId,
  };
}

/* ─── Corroboration ────────────────────────────────────────────────────── */

export type CorroborationLevel = "strong" | "partial" | "single";

export const CORROBORATION_LABEL: Record<CorroborationLevel, string> = {
  strong: "Well corroborated",
  partial: "Partly corroborated",
  single: "Single source",
};

/**
 * How many independent sources back the situation: its own cameras plus any
 * nearby camera the agent found confirming it, and the distinct model families
 * (versions ignored) that raised its detections.
 * Strong = 2+ cameras and 2+ models · partial = one of the two · single = neither.
 */
export function corroborationOf(s: Pick<Situation, "signals" | "nearby">) {
  const cameras = new Set(s.signals.map((x) => x.camera));
  const nearbyConfirms = s.nearby.filter((n) => n.result === "confirms");
  for (const n of nearbyConfirms) cameras.add(n.camera);
  const models = new Set(s.signals.map((x) => x.model.split(" ")[0]));
  const level: CorroborationLevel =
    cameras.size >= 2 && models.size >= 2 ? "strong" : cameras.size >= 2 || models.size >= 2 ? "partial" : "single";
  return { cameras: cameras.size, models: models.size, nearbyConfirms: nearbyConfirms.length, level };
}
