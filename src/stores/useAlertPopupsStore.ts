import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Severity } from "@/types/detection";

/* Which detection severities pop up on screen. System Configuration →
   Notifications sets it; Live Monitoring reads it before raising a corner
   card. A severity that is switched off still reaches the Detection Feed and
   the Detections tab, it just doesn't interrupt anyone. Persisted so the
   choice survives a reload and carries across the prototypes. */

export const POPUP_SEVERITIES: readonly Severity[] = ["critical", "medium", "low"];

interface AlertPopupsState {
  severities: Severity[];
  setSeverity: (severity: Severity, on: boolean) => void;
}

export const useAlertPopupsStore = create<AlertPopupsState>()(
  persist(
    (set) => ({
      severities: [...POPUP_SEVERITIES],
      setSeverity: (severity, on) =>
        set((s) => ({
          // Kept in severity order, so the list reads the same however it was toggled.
          severities: POPUP_SEVERITIES.filter((x) => (x === severity ? on : s.severities.includes(x))),
        })),
    }),
    { name: "accel-alert-popups" },
  ),
);
