import * as React from "react";
import { create } from "zustand";

/** Model roll-up shown in the top bar while Model Deployment is open. */
export interface ModelStatusCounts {
  active: number;
  offline: number;
}

interface ModelStatusState {
  counts: ModelStatusCounts | null;
  setCounts: (counts: ModelStatusCounts | null) => void;
}

/* Client-only UI state: the page that owns the deployments publishes the
   counts, and the top bar (SystemStatusMenu) shows them. Not persisted. */
export const useModelStatusStore = create<ModelStatusState>((set) => ({
  counts: null,
  setCounts: (counts) => set({ counts }),
}));

/** Show `counts` in the top bar while the calling page is mounted (null hides them). */
export function usePublishModelStatus(counts: ModelStatusCounts | null) {
  const setCounts = useModelStatusStore((s) => s.setCounts);
  const active = counts?.active;
  const offline = counts?.offline;
  React.useEffect(() => {
    setCounts(active === undefined || offline === undefined ? null : { active, offline });
  }, [active, offline, setCounts]);
  React.useEffect(() => () => setCounts(null), [setCounts]);
}
