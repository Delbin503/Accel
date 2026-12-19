import { BellRing, FlaskConical } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";

/* ──────────────────────────────────────────────────────────────────────────
   PROTOTYPE-ONLY. Forces the Alerts and Cases lists into each state, and
   sends a mock push notification to the device.
   ────────────────────────────────────────────────────────────────────────── */

export type ForcedState = "normal" | "loading" | "empty" | "error";

const OPTIONS: { key: ForcedState; label: string }[] = [
  { key: "normal", label: "Populated" },
  { key: "loading", label: "Loading" },
  { key: "empty", label: "Empty" },
  { key: "error", label: "Error" },
];

export function StateTester({ value, onChange, onPush }: { value: ForcedState; onChange: (s: ForcedState) => void; onPush: () => void }) {
  return (
    <div data-slot="mobile-state-tester" className="flex items-center gap-2 rounded-lg border border-dashed border-warning/50 bg-warning/[0.06] px-2.5 py-1.5">
      <span data-slot="mobile-state-tester-label" className="inline-flex items-center gap-1 text-2xs font-bold tracking-wider text-warning uppercase">
        <FlaskConical className="size-3" />
        Dev · State
      </span>
      <SegmentedControl
        type="single"
        size="sm"
        value={value}
        onValueChange={(next) => next && onChange(next as ForcedState)}
        className="flex items-center gap-1 rounded-none bg-transparent p-0"
      >
        {OPTIONS.map((o) => (
          <SegmentedControlItem
            key={o.key}
            value={o.key}
            className="h-auto rounded-md px-2 py-1 font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=on]:bg-warning/20 data-[state=on]:text-warning data-[state=on]:shadow-none"
          >
            {o.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <Button variant="ghost" size="xs" onClick={onPush} className="font-semibold text-warning hover:bg-warning/20 hover:text-warning">
        <BellRing /> Send push
      </Button>
    </div>
  );
}
