import * as React from "react";
import { create } from "zustand";
import { MOCK_DEPLOYMENTS } from "@/mocks/deployments";
import type { DeploymentData } from "@/types/deployments";

/** Model roll-up shown as the Models row in the top bar's System Status menu. */
export interface ModelStatusCounts {
  active: number;
  offline: number;
}

/** A model is Active while any of its cameras runs it, otherwise Offline. */
export function countModelStatus(deployments: Pick<DeploymentData, "modelId" | "status">[]): ModelStatusCounts {
  const active = new Set<string>();
  const all = new Set<string>();
  for (const d of deployments) {
    all.add(d.modelId);
    if (d.status === "active") active.add(d.modelId);
  }
  return { active: active.size, offline: all.size - active.size };
}

interface ModelStatusState {
  counts: ModelStatusCounts;
  setCounts: (counts: ModelStatusCounts) => void;
}

/* Client-only UI state. Starts from the shared mock deployments (the
   prototypes refine this in prototypes/_shared/modelStatusSeed.ts), so every
   module's System Status menu has the counts; Model Deployment publishes fresh ones as
   models are deployed, and they stay when you move to another module. */
export const useModelStatusStore = create<ModelStatusState>((set) => ({
  counts: countModelStatus(MOCK_DEPLOYMENTS),
  setCounts: (counts) => set({ counts }),
}));

/** Publish `counts` to the System Status menu (null leaves the last known counts). */
export function usePublishModelStatus(counts: ModelStatusCounts | null) {
  const setCounts = useModelStatusStore((s) => s.setCounts);
  const active = counts?.active;
  const offline = counts?.offline;
  React.useEffect(() => {
    if (active !== undefined && offline !== undefined) setCounts({ active, offline });
  }, [active, offline, setCounts]);
}
