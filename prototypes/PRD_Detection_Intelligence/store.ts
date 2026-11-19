import { create } from "zustand";
import type { Situation } from "./data";

/* PROTOTYPE-ONLY. What operators did to situations (escalate, link, dismiss,
   restore, tick recommended steps). Shared across this prototype's pages (DIP tab,
   Incident Cases) and kept in memory, like the incident-cases store, so a reload
   starts clean. In the real app this is server state (TanStack Query), not Zustand. */

export type SituationPatch = Pick<Situation, "status" | "caseId" | "dismissal">;

interface DipState {
  overrides: Record<string, SituationPatch>;
  patch: (id: string, p: SituationPatch) => void;
  /** Recommended steps ticked off, by situation id → step indexes. Shared by the drawer and the card. */
  doneSteps: Record<string, number[]>;
  toggleStep: (id: string, step: number) => void;
}

export const useDipStore = create<DipState>()((set) => ({
  overrides: {},
  patch: (id, p) => set((s) => ({ overrides: { ...s.overrides, [id]: p } })),
  doneSteps: {},
  toggleStep: (id, step) =>
    set((s) => {
      const current = s.doneSteps[id] ?? [];
      const next = current.includes(step) ? current.filter((i) => i !== step) : [...current, step];
      return { doneSteps: { ...s.doneSteps, [id]: next } };
    }),
}));

const NONE: number[] = [];

/** The ticked step indexes for one situation (stable empty array when none). */
export function useDoneSteps(id: string) {
  return useDipStore((s) => s.doneSteps[id] ?? NONE);
}
