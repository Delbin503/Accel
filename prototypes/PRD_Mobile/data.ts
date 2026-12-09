/* ──────────────────────────────────────────────────────────────────────────
   PROTOTYPE-ONLY mock data for the Accel mobile app (Phase 2).

   Alerts are DIP situations (prototypes/PRD_Detection_Intelligence) — the
   phone only gets what DIP has already combined, never the raw detection
   stream. Like the DIP tab, it shows severity, never the internal risk score
   (that is only used to sort). Cases are the Phase 1 incident-case mocks.
   ────────────────────────────────────────────────────────────────────────── */

import { MOCK_CASES, ASSIGNEES } from "@/mocks/incidentCases";
import { EVENT_IMAGES } from "@/mocks/detectionImages";
import type { Severity } from "@/types/detection";
import type { CaseStatus, IncidentCase } from "@/types/incidents";
import { SITUATIONS, USE_CASE_LABEL, formatMinutes, lifecycleOf, needsAction, scoreOf, type Lifecycle, type Situation } from "../PRD_Detection_Intelligence/data";
import { keyFrame, severityOf } from "../PRD_Detection_Intelligence/helpers";

export const ME = { name: "Sze Hui", id: "USR-001", role: "Owner", org: "Accel Security Ops" };
/** The signed-in user's profile, as on the web Profile page (Personal Info, Role & Workspace, Authentication). */
export const ME_PROFILE = {
  firstName: "Sze",
  lastName: "Hui",
  email: "szehui@accel.ai",
  phone: "+65 9123 4567",
  department: "Security Operations",
  joined: "Mar 25, 2026",
  passwordChanged: "14 days ago",
  twoFactor: true,
};
export { ASSIGNEES };

export interface MobileAlert {
  id: string;
  title: string;
  summary: string;
  useCase: string;
  severity: Severity;
  score: number;
  lifecycle: Lifecycle;
  /** DIP thinks someone should look now (alerting or cooling down from an alert). */
  urgent: boolean;
  site: string;
  siteDisplay: string;
  areaDisplay: string;
  cameras: string[];
  /** ISO date (YYYY-MM-DD) — what the date range bar filters on. */
  date: string;
  dateDisplay: string;
  startedAt: string;
  duration: string;
  image?: string;
  recommendation: string[];
  signals: Situation["signals"];
  /** Case already raised on the desktop before the phone saw it. */
  caseId?: string;
  /** The DIP situation itself — the detail screen shows the same sections as the DIP drawer. */
  situation: Situation;
}

function toAlert(s: Situation): MobileAlert {
  return {
    id: s.id,
    title: s.title,
    summary: s.summary ?? s.ruleSummary,
    useCase: USE_CASE_LABEL[s.useCase],
    severity: severityOf(s),
    score: scoreOf(s),
    lifecycle: lifecycleOf(s),
    urgent: needsAction(s),
    site: s.site,
    siteDisplay: s.siteDisplay,
    areaDisplay: s.areaDisplay,
    cameras: s.cameras,
    date: s.date,
    dateDisplay: s.dateDisplay,
    startedAt: s.startedAt,
    duration: formatMinutes(s.minutes),
    image: keyFrame(s),
    recommendation: s.recommendation,
    signals: s.signals,
    caseId: s.caseId,
    situation: s,
  };
}

/** Newest day first, then highest score first — what an on-call operator reads top-down. */
export const ALERTS: MobileAlert[] = SITUATIONS.filter((s) => s.status !== "dismissed")
  .map(toAlert)
  .sort((a, b) => (a.dateDisplay === b.dateDisplay ? b.score - a.score : a.dateDisplay < b.dateDisplay ? 1 : -1));

export const TODAY = "19 May 2026";

export const USE_CASE_OPTIONS = Array.from(new Map(ALERTS.map((a) => [a.situation.useCase, a.useCase])).entries()).map(([value, label]) => ({ value, label }));

export const SEVERITY_OPTIONS: { value: Severity; label: string }[] = [
  { value: "critical", label: "Critical" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

export const AREA_OPTIONS = Array.from(new Map(ALERTS.map((a) => [a.situation.area, a.areaDisplay])).entries())
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label));

/** The web feed's Detection Model filter, from the models behind each alert's signals. */
export const MODEL_OPTIONS = [...new Set(ALERTS.flatMap((a) => a.situation.signals.map((sig) => sig.model)))]
  .sort((a, b) => a.localeCompare(b))
  .map((m) => ({ value: m, label: m }));

/** The web Detection Feed's date presets, against the prototype's "today" (19 May 2026). */
export const DATE_PRESETS = [
  { key: "all", label: "All time", from: "", to: "" },
  { key: "today", label: "Today", from: "2026-05-19", to: "2026-05-19" },
  { key: "yesterday", label: "Yesterday", from: "2026-05-18", to: "2026-05-18" },
  { key: "week", label: "This week", from: "2026-05-13", to: "2026-05-19" },
  { key: "month", label: "This month", from: "2026-05-01", to: "2026-05-19" },
] as const;
export const TODAY_ISO = "2026-05-19";

export const SITES =Array.from(new Map(ALERTS.map((a) => [a.site, a.siteDisplay])).entries()).map(([value, label]) => ({ value, label }));

export const CASES: IncidentCase[] = MOCK_CASES;

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  open: "Open",
  "in-review": "In review",
  "action-taken": "Action taken",
  closed: "Closed",
};

export const SEVERITY_LABEL: Record<Severity, string> = { critical: "Critical", medium: "Medium", low: "Low" };

export const LIFECYCLE_LABEL: Record<Lifecycle, string> = {
  rising: "Rising",
  active: "Active",
  cooling: "Cooling",
  watching: "Watching",
  cleared: "Cleared",
};

/** Same reasons as the Detection Feed's "Dismiss as False Positive" dialog (src/pages/detection-feed/DismissModal.tsx). */
export const DISMISS_REASONS = [
  { id: "wrong-class", label: "Wrong object class", description: "Model misclassified what it saw" },
  { id: "wrong-person", label: "Wrong person", description: "Re-ID matched incorrectly" },
  { id: "known-exemption", label: "Known exemption", description: "Authorized activity not in rules yet" },
  { id: "staged", label: "Staged event", description: "Drill, test, maintenance" },
  { id: "threshold", label: "Threshold tuning needed", description: "Trigger should be less sensitive" },
  { id: "other", label: "Other", description: "Specify in notes" },
];

/** Same response targets as the Detection Feed's "Escalate to Incident Case" dialog (src/pages/detection-feed/EscalateModal.tsx). */
export const SLA_BY_SEVERITY: Record<Severity, { acknowledge: string; action: string; resolution: string }> = {
  critical: { acknowledge: "15 min", action: "1 hour", resolution: "4 hours" },
  medium: { acknowledge: "1 hour", action: "4 hours", resolution: "24 hours" },
  low: { acknowledge: "4 hours", action: "12 hours", resolution: "72 hours" },
};

/** Mock "photos from the phone camera" — the frames we have on hand. */
export const MOCK_PHOTOS: string[] = Object.values(EVENT_IMAGES);

/** Severity chip colours for the Raise Case and Edit Case sheets (static so Tailwind generates them). */
export const SEV_OPTION_STYLES: Record<Severity, string> = {
  critical: "data-[state=on]:bg-severity-critical/15 data-[state=on]:text-severity-critical border-severity-critical",
  medium: "data-[state=on]:bg-severity-medium/15 data-[state=on]:text-severity-medium border-severity-medium",
  low: "data-[state=on]:bg-severity-low/15 data-[state=on]:text-severity-low border-severity-low",
};
