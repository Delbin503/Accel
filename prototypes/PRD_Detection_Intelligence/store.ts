import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Situation } from "./data";

/* PROTOTYPE-ONLY. What operators did to situations (escalate, link, dismiss,
   restore). Persisted for the browser tab — like the incident-cases store — so
   going to Incident Cases and back keeps a situation escalated. In the real app
   this is server state (TanStack Query), not Zustand. */

export type SituationPatch = Pick<Situation, "status" | "caseId" | "dismissal">;

interface DipState {
  overrides: Record<string, SituationPatch>;
  patch: (id: string, p: SituationPatch) => void;
}

export const useDipStore = create<DipState>()(
  persist(
    (set) => ({
      overrides: {},
      patch: (id, p) => set((s) => ({ overrides: { ...s.overrides, [id]: p } })),
    }),
    { name: "accel-dip-situations", version: 1, storage: createJSONStorage(() => sessionStorage) }
  )
);
