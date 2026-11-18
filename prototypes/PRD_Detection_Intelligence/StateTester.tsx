import { FlaskConical } from "lucide-react";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";

/* ──────────────────────────────────────────────────────────────────────────
   PROTOTYPE-ONLY. Forces the Situations view into each state for review.
   Adds "Locked" (a plan below Professional) to the Phase 1 states.
   ────────────────────────────────────────────────────────────────────────── */

export type DipForcedState = "normal" | "loading" | "empty" | "error" | "locked";

const OPTIONS: { key: DipForcedState; label: string }[] = [
  { key: "normal", label: "Populated" },
  { key: "loading", label: "Loading" },
  { key: "empty", label: "Empty" },
  { key: "error", label: "Error" },
  { key: "locked", label: "Locked plan" },
];

export function StateTester({ value, onChange }: { value: DipForcedState; onChange: (s: DipForcedState) => void }) {
  return (
    <div data-slot="dip-state-tester" className="flex items-center gap-2 rounded-lg border border-dashed border-warning/50 bg-warning/[0.06] px-2.5 py-1.5">
      <span className="inline-flex items-center gap-1 text-2xs font-bold uppercase tracking-wider text-warning">
        <FlaskConical className="size-3" />
        Dev · State
      </span>
      <SegmentedControl
        type="single"
        size="sm"
        value={value}
        onValueChange={(next) => next && onChange(next as DipForcedState)}
        className="flex items-center gap-1 rounded-none bg-transparent p-0"
      >
        {OPTIONS.map((o) => (
          <SegmentedControlItem
            key={o.key}
            value={o.key}
            className="h-auto rounded-md px-2 py-1 font-semibold transition-colors text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:bg-warning/20 data-[state=on]:text-warning data-[state=on]:shadow-none"
          >
            {o.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </div>
  );
}
