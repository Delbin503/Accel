import * as React from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronRight, Clock, MapPin, Sparkles } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { ItemButton } from "@accel/ui/components/ui/item";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { DetailDrawerFooterStart } from "@accel/ui/components/shared/DetailDrawer";
import { cn } from "@accel/ui/lib/utils";
import { EventDrawer } from "@/pages/detection-feed/EventDrawer";
import type { DetectionEvent } from "@/types/detection";
import { SITUATIONS, USE_CASE_LABEL, formatMinutes, scoreOf } from "./data";
import { riskBand } from "./helpers";
import { RiskBandBadge, RiskScore } from "./parts";
import { useDipStore } from "./store";
import { SituationDrawer } from "./SituationDrawer";

const EDGE = { critical: "border-l-severity-critical", warning: "border-l-warning", success: "border-l-success" } as const;

/**
 * The DIP situation an Incident Case was raised from, shown in the case drawer.
 * Clicking it opens the DIP situation drawer on top of the case; detections
 * inside open on top of that. Registered with the case drawer through
 * `dipCaseLinks` (LinkedRecordSourcesContext).
 */
export function CaseSituationCard({ id }: { id: string }) {
  const navigate = useNavigate();
  const override = useDipStore((st) => st.overrides[id]);
  const base = SITUATIONS.find((x) => x.id === id);
  const [open, setOpen] = React.useState(false);
  const [event, setEvent] = React.useState<DetectionEvent | null>(null);
  if (!base) return null;
  const s = { ...base, ...override };
  const band = riskBand(scoreOf(s));

  return (
    <>
      <ItemButton
        variant="plain"
        data-slot="dip-case-situation-card"
        onClick={() => setOpen(true)}
        aria-label={`DIP situation ${s.id}: ${s.title} — view details`}
        className={cn(
          "grid w-full grid-cols-[48px_1fr_auto] items-start gap-3 rounded-xl border border-l-[3px] border-border bg-card p-3 text-left transition-colors hover:bg-muted/30",
          EDGE[band.tone]
        )}
      >
        <span className="pt-0.5">
          <RiskScore situation={s} />
        </span>
        <span className="min-w-0 space-y-1.5">
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone="violet" dot={false} className="gap-1">
              <Sparkles className="size-3" />
              DIP
            </StatusBadge>
            <RiskBandBadge situation={s} />
            <StatusBadge tone="neutral" dot={false}>{USE_CASE_LABEL[s.useCase]}</StatusBadge>
          </span>
          <span className="block text-sm font-semibold text-foreground">{s.title}</span>
          <span className="line-clamp-2 block text-sm leading-relaxed text-muted-foreground">{s.summary ?? s.ruleSummary}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" />
              {s.areaDisplay}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              From {s.startedAt} · {formatMinutes(s.minutes)}
            </span>
            <span>
              {s.id} · {s.signals.length} detections combined
            </span>
          </span>
        </span>
        <ChevronRight className="mt-1 size-4 text-muted-foreground" aria-hidden />
      </ItemButton>

      <SituationDrawer
        situation={open ? s : null}
        open={open}
        onClose={() => setOpen(false)}
        onEscalate={() => {}}
        onLink={() => {}}
        onDismiss={() => {}}
        onViewCase={() => setOpen(false)}
        onRestore={() => {}}
        onOpenEvent={setEvent}
        footer={
          <>
            <DetailDrawerFooterStart>
              <span className="text-xs text-muted-foreground">This case was raised from this situation.</span>
            </DetailDrawerFooterStart>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
              Back to case
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => navigate("/dip")}>
              <Sparkles className="size-3.5" />
              Open in DIP
            </Button>
          </>
        }
      />

      <EventDrawer
        event={event}
        open={!!event}
        onClose={() => setEvent(null)}
        onEscalate={() => toast.message("This detection is already part of the case.")}
        onDismiss={() => toast.message("Dismiss from DIP so it learns from it.")}
      />
    </>
  );
}
