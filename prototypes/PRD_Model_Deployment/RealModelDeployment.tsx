import { ReidModelDeployment } from "../PRD_Phase_1_3/reid/ReidModelDeployment";
import type { ForcedState } from "./shared";

export default function RealModelDeployment({
  forced,
  onResolveForced,
}: {
  forced: ForcedState;
  onResolveForced: () => void;
}) {
  // The real page renders each data-state inside its own chrome (header + the
  // Deploy / Models tabs), so loading / empty / error keep the real layout.
  // Deploy failures surface as a toast from the deploy action (try deploying
  // the "Muzzle Detection Protocol" model) — not as a forced page state.
  // Phase 1 and Phase 1.3 are merged: this is the Phase 1.3 page (RE-ID
  // calibration, deploy progress), shared with the Re-ID module.
  return <ReidModelDeployment forcedState={forced} onRetry={onResolveForced} />;
}
