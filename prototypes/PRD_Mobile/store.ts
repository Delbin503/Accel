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
  /** Signed in on this phone. The prototype opens on the Sign In screen. */
  signedIn: boolean;
  /** Has signed in before, so Face ID can be offered. */
  hasSignedIn: boolean;
  signIn: () => void;
  signOut: () => void;
  acknowledge: (id: string) => void;
  dismiss: (id: string, reason: string) => void;
  assignAlert: (id: string, name: string) => void;
  escalate: (id: string) => void;
  raiseCase: (input: RaiseCaseInput) => string;
  /** Link an alert to an open case (the Detection Feed's "Link Existing Case"). */
  linkCase: (alertId: string, caseId: string) => void;
  setCaseStatus: (id: string, status: CaseStatus) => void;
  reassignCase: (id: string, name: string) => void;
  addNote: (id: string, text: string, photo?: string) => void;
  /* The web case drawer's Update Case menu: Edit Case, Link New Incidents, Delete Case. */
  editCase: (id: string, patch: { title: string; severity: Severity; notes: string }) => void;
  linkEvents: (id: string, eventIds: string[]) => void;
  deleteCase: (id: string) => void;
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
  signedIn: false,
  hasSignedIn: false,
  signIn: () => set({ signedIn: true, hasSignedIn: true }),
  signOut: () => set({ signedIn: false }),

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

  linkCase: (alertId, caseId) => {
    const ex = get().extras[caseId] ?? { photos: [], alertIds: [] };
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id === caseId ? { ...c, updatedAtDisplay: NOW, activity: [activity("link", `Alert ${alertId} linked`, `By ${ME.name} on the Accel mobile app.`), ...c.activity] } : c
      ),
      extras: { ...s.extras, [caseId]: { ...ex, alertIds: [...ex.alertIds, alertId] } },
      alerts: { ...s.alerts, [alertId]: { ...s.alerts[alertId], state: "acknowledged", caseId } },
    }));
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
  editCase: (id, patch) =>
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id === id ? { ...c, ...patch, updatedAtDisplay: NOW, activity: [activity("edit", "Case details edited", `By ${ME.name}`), ...c.activity] } : c
      ),
    })),
  linkEvents: (id, eventIds) =>
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id === id
          ? {
              ...c,
              incidentIds: [...c.incidentIds, ...eventIds.filter((e) => !c.incidentIds.includes(e))],
              updatedAtDisplay: NOW,
              activity: [activity("link", `${eventIds.length} incident${eventIds.length === 1 ? "" : "s"} linked`, eventIds.join(", ")), ...c.activity],
            }
          : c
      ),
    })),
  deleteCase: (id) =>
    set((s) => ({
      cases: s.cases.filter((c) => c.id !== id),
      alerts: Object.fromEntries(Object.entries(s.alerts).map(([k, m]) => [k, m.caseId === id ? { ...m, caseId: undefined } : m])),
    })),
  setPrefs: (patch) => set((s) => ({ prefs: { ...s.prefs, ...patch } })),
}));

/** Alerts that still need someone: DIP says urgent and nobody has acted on it yet. */
export function needsMe(id: string, urgent: boolean, alerts: Record<string, AlertMeta>): boolean {
  return urgent && alerts[id]?.state === "new";
}
