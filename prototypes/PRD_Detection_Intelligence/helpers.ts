import { MOCK_EVENTS } from "@/mocks/detectionFeed";
import { eventImage } from "@/mocks/detectionImages";
import type { DetectionEvent } from "@/types/detection";
import { ALERT_AT, CLEAR_BELOW, scoreOf, type Situation } from "./data";

/** Text colour for a score: alerting / in the 50–79 band / below the clear line. */
export function scoreTextClass(score: number) {
  return score >= ALERT_AT ? "text-severity-critical" : score >= CLEAR_BELOW ? "text-warning" : "text-success";
}

/** Risk band for a score — label + StatusBadge tone. */
export function riskBand(score: number): { label: string; tone: "critical" | "warning" | "success" } {
  if (score >= ALERT_AT) return { label: "High risk", tone: "critical" };
  if (score >= CLEAR_BELOW) return { label: "Elevated", tone: "warning" };
  return { label: "Low risk", tone: "success" };
}

/** Headline numbers for the drawer's risk panel, read from the score history. */
export function riskStats(s: Situation) {
  const h = s.history;
  const last = h[h.length - 1];
  const prev = h.length > 1 ? h[h.length - 2] : last;
  const peak = h.reduce((best, p) => (p.score > best.score ? p : best), h[0]);
  const firstAlert = h.find((p) => p.score >= ALERT_AT);
  return {
    delta: last.score - prev.score,
    deltaSince: prev.t,
    peak: peak.score,
    peakAt: peak.t,
    firstAlertAt: firstAlert?.t ?? null,
  };
}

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
    severity: scoreOf(s) >= ALERT_AT ? "critical" : "medium",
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
