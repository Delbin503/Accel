import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useLocation } from "react-router-dom";

/* A Run Analysis job that keeps going while the user works elsewhere.
 *
 * The run is timed from `startedAt`, so its progress is the same wherever it
 * is read: the Run Analysis page, the notification bell's ring, or the running
 * card at the top of the notifications drawer. Kept in sessionStorage so it
 * survives moving between modules (each prototype is its own page).
 *
 * Whoever notices the time is up first calls `finish()`; only that call gets
 * the run back, so the "Analysis completed" toast fires exactly once. The Run
 * Analysis page then `collect()`s the result into its history. */

/** The pipeline stages, with the time left (seconds) when each one starts. */
export const ANALYSIS_STAGES: { label: string; etaSec: number }[] = [
  { label: "Uploading footage to processing pipeline…", etaSec: 32 },
  { label: "Initializing model inference engine…", etaSec: 24 },
  { label: "Scanning frames & extracting detections…", etaSec: 16 },
  { label: "Generating VLM reasoning narrative…", etaSec: 8 },
  { label: "Finalising scores & compiling report…", etaSec: 3 },
];

/** How long a run takes end to end. */
export const ANALYSIS_DURATION_MS = ANALYSIS_STAGES[0].etaSec * 1000;

/** Where the run analysis page lives. */
export const ANALYSIS_PATH = "/analysis";
/** Whether a route is the Run Analysis page — "/analysis", or a module's copy of it ("/reid/analysis"). */
export const isAnalysisPath = (pathname: string) =>
  pathname === ANALYSIS_PATH || pathname.startsWith(`${ANALYSIS_PATH}/`) || pathname.endsWith(ANALYSIS_PATH);

export interface AnalysisOutcome {
  tone: "success" | "warning" | "error";
  title: string;
  description: string;
}

export interface BackgroundAnalysis {
  id: string;
  name: string;
  models: number;
  startedAt: number;
  durationMs: number;
  /** What the completion toast and notification say. */
  outcome: AnalysisOutcome;
  /** The page's own result data, handed back when the user returns to it. */
  payload: unknown;
  status: "running" | "done";
  /** The Run Analysis page has taken the result into its history. */
  collected: boolean;
}

interface AnalysisRunState {
  run: BackgroundAnalysis | null;
  /** Finished runs the page has collected — newest first. */
  history: unknown[];
  start: (r: Omit<BackgroundAnalysis, "startedAt" | "status" | "collected">) => void;
  /** Marks the run done. Returns it only to the caller that finished it. */
  finish: () => BackgroundAnalysis | null;
  /** The page took the result; keep its history entry. */
  collect: (historyEntry: unknown) => void;
  cancel: () => void;
  /** Run whose bottom-right status card the user closed (the run keeps going). */
  statusHiddenFor: string | null;
  hideStatus: (runId: string) => void;
}

export const useAnalysisRunStore = create<AnalysisRunState>()(
  persist(
    (set, get) => ({
      run: null,
      history: [],
      // A new run always shows its card — run ids can repeat, so a "Hide" on an
      // earlier run must not carry over.
      start: (r) => set({ run: { ...r, startedAt: Date.now(), status: "running", collected: false }, statusHiddenFor: null }),
      finish: () => {
        const run = get().run;
        if (!run || run.status !== "running") return null;
        set({ run: { ...run, status: "done" } });
        return run;
      },
      collect: (entry) =>
        set((s) =>
          s.run && !s.run.collected ? { run: { ...s.run, collected: true }, history: [entry, ...s.history] } : s
        ),
      cancel: () => set({ run: null }),
      statusHiddenFor: null,
      hideStatus: (runId) => set({ statusHiddenFor: runId }),
    }),
    { name: "accel-analysis-run", storage: createJSONStorage(() => sessionStorage) }
  )
);

/** Where a run is at a moment: stage, percent and seconds left. */
export function analysisProgress(run: Pick<BackgroundAnalysis, "startedAt" | "durationMs">, now: number) {
  const elapsed = Math.max(0, now - run.startedAt);
  const frac = Math.min(1, elapsed / run.durationMs);
  const total = ANALYSIS_STAGES[0].etaSec;
  // A stage starts once the time left drops to its ETA.
  const leftSec = (1 - frac) * total;
  let stage = 0;
  ANALYSIS_STAGES.forEach((s, i) => {
    if (leftSec <= s.etaSec) stage = i;
  });
  return {
    stage,
    label: ANALYSIS_STAGES[stage].label,
    pct: Math.round(frac * 100),
    remainingSec: Math.ceil(leftSec),
    done: frac >= 1,
  };
}

/** Whether the bottom-right analysis card is on screen: a run is going, the
 *  user hasn't closed its card, and this isn't the Run Analysis page. Other
 *  bottom-right pop-ups (live detections) move up while it shows. */
export function useAnalysisStatusShown() {
  const { pathname } = useLocation();
  return useAnalysisRunStore(
    (s) => s.run?.status === "running" && s.statusHiddenFor !== s.run.id && !isAnalysisPath(pathname)
  );
}
