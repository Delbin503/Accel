import { useLocation, useNavigate } from "react-router-dom";
import { List, Sparkles } from "lucide-react";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";

/* Same look as Model Deployment's "Deploy | Models" switch in the page header:
   an outlined track, the active segment filled in brand orange. */
const ITEM =
  "h-full rounded px-2.5 font-semibold hover:bg-muted data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground data-[state=on]:shadow-none data-[state=on]:hover:bg-primary-fill";

/** DIP (scored situations) ↔ Events (every detection — the Phase 1 feed). In the page header's actions on both tabs. */
export function ViewTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const value = pathname.startsWith("/detection-feed/events") ? "feed" : "dip";
  return (
    <SegmentedControl
      data-slot="dip-view-tabs"
      type="single"
      aria-label="Detection Feed view"
      value={value}
      onValueChange={(next) => next && navigate(next === "dip" ? "/detection-feed/dip" : "/detection-feed/events")}
      className="h-7 rounded-md border border-border bg-background p-0.5"
    >
      <SegmentedControlItem value="dip" className={ITEM}>
        <Sparkles className="size-3.5" />
        DIP
      </SegmentedControlItem>
      <SegmentedControlItem value="feed" className={ITEM}>
        <List className="size-3.5" />
        Events
      </SegmentedControlItem>
    </SegmentedControl>
  );
}
