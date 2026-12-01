import { create } from "zustand";
import type { CaseActivity, CaseStatus, IncidentCase } from "@/types/incidents";
import type { Severity } from "@/types/detection";
import { ALERTS, ASSIGNEES, CASES, CASE_STATUS_LABEL, ME, SITES } from "./data";

/* ──────────────────────────────────────────────────────────────────────────
   PROTOTYPE-ONLY client state for the mobile app: what the operator did to
   each alert, the cases (seeded from the Phase 1 mocks, plus any raised on
   the phone) and the notification preferences. In the product these are
   server state (TanStack Query) — here they live in one store so every
   screen sees the same thing.
   ────────────────────────────────────────────────────────────────────────── */

export type AlertState = "new" | "acknowledged" | "dismissed";

export interface AlertMeta {
  state: AlertState;
  caseId?: string;
  assignee?: string;
  escalated?: boolean;
  dismissReason?: string;
  at?: string;
}

export type AlertLevel = "critical" | "medium" | "all";

export interface Prefs {
  push: boolean;
  level: AlertLevel;
  sites: Record<string, boolean>;
  quietHours: boolean;
  criticalBreaksQuiet: boolean;
  sound: boolean;
}

export interface CaseExtras {
  photos: string[];
  alertIds: string[];
}

export interface RaiseCaseInput {
  title: string;
  severity: Severity;
  assignee: string;
  notes: string;
  photos: string[];
  alertId?: string;
  site: string;
  siteDisplay: string;
}

interface MobileStore {
  alerts: Record<string, AlertMeta>;
  cases: IncidentCase[];
  extras: Record<string, CaseExtras>;
  prefs: Prefs;
  acknowledge: (id: string) => void;
  dismiss: (id: string, reason: string) => void;
  assignAlert: (id: string, name: string) => void;
  escalate: (id: string) => void;
  raiseCase: (input: RaiseCaseInput) => string;
  setCaseStatus: (id: string, status: CaseStatus) => void;
  reassignCase: (id: string, name: string) => void;
  addNote: (id: string, text: string, photo?: string) => void;
  setPrefs: (patch: Partial<Prefs>) => void;
}

const NOW = "19 May 2026, 14:32";

function activity(type: CaseActivity["type"], title: string, description?: string): CaseActivity {
  return {
    id: `act-m-${Math.random().toString(36).slice(2, 8)}`,
    type,
    timestamp: "2026-05-19T14:32:00Z",
    timestampDisplay: NOW,
    elapsed: "now",
    title,
    description,
  };
}

const initialAlerts = Object.fromEntries(
  ALERTS.map((a) => [a.id, { state: a.caseId ? "acknowledged" : "new", caseId: a.caseId } satisfies AlertMeta])
);

let caseSeq = 201;

export const useMobileStore = create<MobileStore>((set, get) => ({
  alerts: initialAlerts,
  cases: CASES,
  extras: {},
  prefs: {
    push: true,
    level: "critical",
    sites: Object.fromEntries(SITES.map((s) => [s.value, true])),
    quietHours: true,
    criticalBreaksQuiet: true,
    sound: true,
  },

  acknowledge: (id) => set((s) => ({ alerts: { ...s.alerts, [id]: { ...s.alerts[id], state: "acknowledged", at: "now" } } })),
  dismiss: (id, reason) =>
    set((s) => ({ alerts: { ...s.alerts, [id]: { ...s.alerts[id], state: "dismissed", dismissReason: reason, at: "now" } } })),
  assignAlert: (id, name) =>
    set((s) => ({ alerts: { ...s.alerts, [id]: { ...s.alerts[id], assignee: name, state: s.alerts[id].state === "new" ? "acknowledged" : s.alerts[id].state } } })),
  escalate: (id) =>
    set((s) => ({ alerts: { ...s.alerts, [id]: { ...s.alerts[id], escalated: true, state: s.alerts[id].state === "new" ? "acknowledged" : s.alerts[id].state } } })),

  raiseCase: (input) => {
    const id = `CASE-2026-0${caseSeq++}`;
    const assignedTo = ASSIGNEES.find((a) => a.name === input.assignee) ?? { name: ME.name, id: ME.id };
    const created: IncidentCase = {
      id,
      title: input.title,
      severity: input.severity,
      status: "open",
      site: input.site,
      siteDisplay: input.siteDisplay,
      assignedTo,
      incidentIds: [],
      notes: input.notes,
      activity: [
        activity("created", input.alertId ? `Case raised from alert ${input.alertId}` : "Case raised on mobile", `By ${ME.name} on the Accel mobile app.`),
        ...(assignedTo.name !== ME.name ? [activity("reassign", `Assigned to ${assignedTo.name}`)] : []),
      ],
      createdAt: "2026-05-19T14:32:00Z",
      createdAtDisplay: NOW,
      updatedAt: "2026-05-19T14:32:00Z",
      updatedAtDisplay: NOW,
    };
    set((s) => ({
      cases: [created, ...s.cases],
      extras: { ...s.extras, [id]: { photos: input.photos, alertIds: input.alertId ? [input.alertId] : [] } },
      alerts: input.alertId
        ? { ...s.alerts, [input.alertId]: { ...s.alerts[input.alertId], state: "acknowledged", caseId: id } }
        : s.alerts,
    }));
    return id;
  },

  setCaseStatus: (id, status) =>
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id === id && c.status !== status
          ? { ...c, status, updatedAtDisplay: NOW, activity: [activity("status", `Status → ${CASE_STATUS_LABEL[status]}`, `By ${ME.name}`), ...c.activity] }
          : c
      ),
    })),
  reassignCase: (id, name) =>
    set((s) => ({
      cases: s.cases.map((c) => {
        if (c.id !== id || c.assignedTo.name === name) return c;
        const to = ASSIGNEES.find((a) => a.name === name) ?? c.assignedTo;
        return { ...c, assignedTo: to, updatedAtDisplay: NOW, activity: [activity("reassign", `Reassigned to ${to.name}`, `By ${ME.name}`), ...c.activity] };
      }),
    })),
  addNote: (id, text, photo) => {
    const ex = get().extras[id] ?? { photos: [], alertIds: [] };
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id === id ? { ...c, updatedAtDisplay: NOW, activity: [activity("note", photo ? `${ME.name} added a photo` : `${ME.name} added a note`, text || undefined), ...c.activity] } : c
      ),
      extras: photo ? { ...s.extras, [id]: { ...ex, photos: [...ex.photos, photo] } } : s.extras,
    }));
  },
  setPrefs: (patch) => set((s) => ({ prefs: { ...s.prefs, ...patch } })),
}));

/** Alerts that still need someone: DIP says urgent and nobody has acted on it yet. */
export function needsMe(id: string, urgent: boolean, alerts: Record<string, AlertMeta>): boolean {
  return urgent && alerts[id]?.state === "new";
}
