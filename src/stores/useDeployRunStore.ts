import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DeploymentData } from "@/types/deployments";

/* A model deploy rolling out to its cameras while the user works elsewhere —
 * the Model Deployment counterpart of useAnalysisRunStore.
 *
 * Timed from `startedAt`, so its progress reads the same wherever it shows:
 * the bottom-right "Deploying" card (on every page) and the Deploying pills on
 * Model Deployment's Models tab and drawer. Kept in sessionStorage so it
 * survives moving between modules (each prototype is its own page), together
 * with this session's deployment records, which Model Deployment merges back
 * in when it opens again.
 *
 * Whoever notices the time is up first calls `finish()`; only that call gets
 * the run back, so the "deployed" toast fires exactly once. */

/** The rollout stages, with the time left (seconds) when each one starts. */
export const DEPLOY_STAGES: { label: string; etaSec: number }[] = [
  { label: "Packaging the model bundle…", etaSec: 20 },
  { label: "Sending it to the edge agents…", etaSec: 16 },
  { label: "Loading the model on each camera…", etaSec: 11 },
  { label: "Warming up inference…", etaSec: 6 },
  { label: "Checking the first frames…", etaSec: 2 },
];

/** How long a deploy takes end to end. */
export const DEPLOY_DURATION_MS = DEPLOY_STAGES[0].etaSec * 1000;

/** Model Deployment, opened on its Models tab. */
export const DEPLOY_MODELS_PATH = "/deployment?tab=models";

export interface BackgroundDeploy {
  id: string;
  modelName: string;
  /** Cameras the model goes to (offline ones wait as Pending). */
  cameras: number;
  /** The records still rolling out — shown as "Deploying" until it finishes. */
  deploymentIds: string[];
  /** What the finished toast and notification add under the title. */
  doneDescription: string;
  startedAt: number;
  durationMs: number;
  status: "running" | "done";
}

interface DeployRunState {
  run: BackgroundDeploy | null;
  /** Every deployment record made this session, newest first. */
  records: DeploymentData[];
  start: (r: Omit<BackgroundDeploy, "startedAt" | "status" | "durationMs">, records: DeploymentData[]) => void;
  /** Marks the run done. Returns it only to the caller that finished it. */
  finish: () => BackgroundDeploy | null;
  /** Run whose bottom-right card the user closed (the deploy keeps going). */
  statusHiddenFor: string | null;
  hideStatus: (runId: string) => void;
}

export const useDeployRunStore = create<DeployRunState>()(
  persist(
    (set, get) => ({
      run: null,
      records: [],
      start: (r, records) =>
        set((s) => {
          // A redeploy replaces a camera's earlier record for the same model.
          const replaced = new Set(records.map((d) => `${d.modelId}:${d.cameraId}`));
          return {
            run: { ...r, startedAt: Date.now(), durationMs: DEPLOY_DURATION_MS, status: "running" },
            records: [...records, ...s.records.filter((d) => !replaced.has(`${d.modelId}:${d.cameraId}`))],
            statusHiddenFor: null,
          };
        }),
      finish: () => {
        const run = get().run;
        if (!run || run.status !== "running") return null;
        set({ run: { ...run, status: "done" } });
        return run;
      },
      statusHiddenFor: null,
      hideStatus: (runId) => set({ statusHiddenFor: runId }),
    }),
    { name: "accel-deploy-run", storage: createJSONStorage(() => sessionStorage) }
  )
);

/** Where a deploy is at a moment: stage, percent and seconds left. */
export function deployProgress(run: Pick<BackgroundDeploy, "startedAt" | "durationMs">, now: number) {
  const elapsed = Math.max(0, now - run.startedAt);
  const frac = Math.min(1, elapsed / run.durationMs);
  const total = DEPLOY_STAGES[0].etaSec;
  // A stage starts once the time left drops to its ETA.
  const leftSec = (1 - frac) * total;
  let stage = 0;
  DEPLOY_STAGES.forEach((s, i) => {
    if (leftSec <= s.etaSec) stage = i;
  });
  return {
    stage,
    label: DEPLOY_STAGES[stage].label,
    pct: Math.round(frac * 100),
    remainingSec: Math.ceil(leftSec),
    done: frac >= 1,
  };
}

/** Whether the bottom-right "Deploying" card is on screen: a deploy is rolling
 *  out and the user hasn't closed its card. */
export function useDeployStatusShown() {
  return useDeployRunStore((s) => s.run?.status === "running" && s.statusHiddenFor !== s.run.id);
}
