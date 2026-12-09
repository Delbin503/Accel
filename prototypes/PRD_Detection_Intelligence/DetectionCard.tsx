import { ChevronRight, MapPin } from "lucide-react";
import { ItemButton } from "@accel/ui/components/ui/item";
import { cn } from "@accel/ui/lib/utils";
import { eventImage } from "@/mocks/detectionImages";
import { SeverityBadge } from "@/pages/detection-feed/shared";
import { parseEventText } from "@/pages/detection-feed/shared-utils";
import type { DetectionEvent } from "@/types/detection";

const SEVERITY_EDGE: Record<DetectionEvent["severity"], string> = {
  critical: "border-l-severity-critical",
  medium: "border-l-severity-medium",
  low: "border-l-severity-low",
};

/** Placeholder box for frames we don't have: where a person / vehicle would be. */
const BOX: Record<"person" | "vehicle", { box: string; tag: string }> = {
  person: { box: "left-[42%] top-[20%] h-[62%] w-[16%] border-info bg-info/10", tag: "bg-info text-status-foreground" },
  vehicle: { box: "left-[28%] top-[38%] h-[34%] w-[40%] border-violet bg-violet/10", tag: "bg-violet text-status-foreground" },
};

function DetectionThumb({ event, stacked = false }: { event: DetectionEvent; stacked?: boolean }) {
  const frame = eventImage(event.id);
  const kind = event.bboxes[0]?.variant === "vehicle" ? "vehicle" : "person";
  return (
    <div data-slot="dip-detection-thumb" className={cn("relative shrink-0 overflow-hidden rounded-md bg-media", stacked ? "aspect-video w-full" : "h-[76px] w-[120px]")}>
      {frame ? (
        <img src={frame} alt={`${event.camera} at ${event.time} — ${event.typeLabel}`} className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--media-raised),transparent_70%)]" />
          <div className={cn("absolute border-2", BOX[kind].box)}>
            <span className={cn("absolute -top-px left-0 -translate-y-full rounded-sm px-0.5 text-3xs font-semibold", BOX[kind].tag)}>
              {kind}
            </span>
          </div>
        </>
      )}
      <span className={cn("absolute bottom-1 left-1 rounded-sm bg-scrim/60 px-1 py-px font-mono text-media-foreground/85", stacked ? "text-2xs" : "text-3xs")}>
        {event.camera} · {event.time.slice(0, 5)}
      </span>
    </div>
  );
}

/**
 * A detection inside a situation, styled like the Detection Feed's event card
 * (severity edge, frame, badge + type + model, summary, location) but without
 * the per-event actions — the situation owns those. The whole card opens it.
 * `stacked` puts the frame on top, full width — for phone screens.
 */
export function DetectionCard({ event, onOpen, stacked = false }: { event: DetectionEvent; onOpen: () => void; stacked?: boolean }) {
  return (
    <ItemButton
      variant="plain"
      data-slot="dip-detection-card"
      onClick={onOpen}
      aria-label={`${event.typeLabel}, ${event.time.slice(0, 5)} — view details`}
      className={cn(
        "w-full items-start gap-3 rounded-xl border border-l-[3px] border-border bg-card p-3 text-left transition-colors hover:bg-muted/30",
        stacked ? "flex flex-col" : "grid grid-cols-[120px_1fr_auto]",
        SEVERITY_EDGE[event.severity]
      )}
    >
      <DetectionThumb event={event} stacked={stacked} />
      <span className="min-w-0 space-y-1.5">
        <span className="flex flex-wrap items-center gap-1.5">
          <SeverityBadge severity={event.severity} />
          <span className="text-sm font-semibold text-foreground">{event.typeLabel}</span>
          <span className="inline-flex items-center gap-1 rounded border border-violet/20 bg-violet/15 px-1.5 py-px font-mono text-2xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-violet" />
            {event.model}
          </span>
        </span>
        <span className="line-clamp-2 block text-sm leading-relaxed text-muted-foreground">{parseEventText(event.summary)}</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="size-3" />
          {event.areaDisplay} · {event.camera} · {event.time.slice(0, 5)}
        </span>
      </span>
      {!stacked && <ChevronRight className="mt-1 size-4 text-muted-foreground" aria-hidden />}
    </ItemButton>
  );
}
