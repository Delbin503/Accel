import * as React from "react";
import { MapPin, RotateCcw, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import type { DetectionEvent } from "@/types/detection";
import { signalEvents } from "./helpers";
import { DetectionCard } from "./DetectionCard";
import { RecommendationPanel } from "./Recommendation";
import { CorroborationBadge, CorroborationPanel } from "./Corroboration";
import { PredictionCard } from "./Prediction";
import { Button } from "@accel/ui/components/ui/button";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import {
  DetailDrawer,
  DetailDrawerBody,
  DetailDrawerDescription,
  DetailDrawerFooter,
  DetailDrawerFooterStart,
  DetailDrawerHeader,
  DetailDrawerSection,
  DetailDrawerTitle,
} from "@accel/ui/components/shared/DetailDrawer";
import { USE_CASE_LABEL, formatMinutes, type Situation } from "./data";
import { EntityGrid, SituationSeverityBadge, SituationThumb } from "./parts";

interface SituationDrawerProps {
  situation: Situation | null;
  open: boolean;
  onClose: () => void;
  onEscalate: () => void;
  onLink: () => void;
  onDismiss: () => void;
  onViewCase: () => void;
  onRestore: () => void;
  /** Replaces the footer's actions — e.g. opened from an Incident Case, where escalating again makes no sense. */
  footer?: React.ReactNode;
  onOpenEvent: (event: DetectionEvent) => void;
  /** Scroll to a section when the drawer opens — the card's recommendation strip opens it at
      "recommendation", which is the Prediction section (prediction + suggested steps). */
  focus?: "recommendation";
}

export function SituationDrawer({
  situation: s,
  open,
  onClose,
  onEscalate,
  onLink,
  onDismiss,
  onViewCase,
  onRestore,
  footer,
  onOpenEvent,
  focus,
}: SituationDrawerProps) {
  const id = s?.id;
  React.useEffect(() => {
    if (!open || focus !== "recommendation") return;
    /* Wait for the drawer to mount and slide in, then bring the section into view. */
    const t = window.setTimeout(() => {
      document.querySelector('[data-slot="dip-drawer-prediction"]')?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 250);
    return () => window.clearTimeout(t);
  }, [open, focus, id]);

  if (!s) return null;
  const events = signalEvents(s);

  return (
    <DetailDrawer open={open} onOpenChange={(v) => !v && onClose()} size="lg">
      <DetailDrawerHeader data-slot="dip-drawer-header">
        <div className="flex flex-wrap items-center gap-1.5">
          <SituationSeverityBadge situation={s} />
          <StatusBadge tone="neutral" dot={false}>{USE_CASE_LABEL[s.useCase]}</StatusBadge>
          {s.status === "escalated" && <StatusBadge tone="success">Escalated · {s.caseId}</StatusBadge>}
        </div>
        <DetailDrawerTitle className="whitespace-normal leading-snug">{s.title}</DetailDrawerTitle>
        <DetailDrawerDescription>
          <MapPin />
          {s.siteDisplay} · {s.areaDisplay} · {s.id} · {s.dateDisplay}, from {s.startedAt} · developing{" "}
          {formatMinutes(s.minutes)}
        </DetailDrawerDescription>
      </DetailDrawerHeader>

      <DetailDrawerBody data-slot="dip-drawer-body">
        {/* ── Why this is flagged ───────────────────────────────────── */}
        <DetailDrawerSection
          data-slot="dip-drawer-why"
          title={
            <span className="flex items-center gap-2">
              <Sparkles className="size-3.5 text-violet" />
              Why this is flagged
            </span>
          }
          action={
            <StatusBadge tone="violet" dot={false}>{s.summary ? "AI-generated" : "Rule-based · AI summary pending"}</StatusBadge>
          }
        >
          <div className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-[160px_1fr]">
            <SituationThumb situation={s} className="h-24 w-full sm:w-40" />
            <div className="min-w-0 space-y-2">
              {s.summary ? (
                <p className="text-base leading-relaxed text-foreground">{s.summary}</p>
              ) : (
                <>
                  <p className="text-base leading-relaxed text-foreground">{s.ruleSummary}</p>
                  <div className="space-y-1.5" aria-label="AI summary generating">
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                  <p className="text-xs text-muted-foreground">The AI summary is generating — usually under 10 seconds.</p>
                </>
              )}
              <p className="text-xs text-muted-foreground">The AI explains. You decide.</p>
            </div>
          </div>
        </DetailDrawerSection>

        {/* ── Corroboration: independent cameras / models + the nearby-camera agent ── */}
        <DetailDrawerSection
          data-slot="dip-drawer-corroboration"
          title={
            <span className="flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-success" />
              Corroboration
            </span>
          }
          action={<CorroborationBadge situation={s} />}
        >
          <CorroborationPanel key={s.id} situation={s} />
        </DetailDrawerSection>

        {/* ── Prediction + suggested next steps ─────────────────────── */}
        <DetailDrawerSection
          data-slot="dip-drawer-prediction"
          title={
            <span className="flex items-center gap-2">
              <TrendingUp className="size-3.5 text-violet" />
              Prediction
            </span>
          }
          action={<StatusBadge tone="violet" dot={false}>AI-suggested · Beta</StatusBadge>}
        >
          <div className="space-y-4">
            <PredictionCard situation={s} />
            <div data-slot="dip-drawer-recommendation" className="space-y-2">
              <p className="text-xs font-semibold text-foreground">Suggested next steps</p>
              <RecommendationPanel key={s.id} situation={s} />
            </div>
          </div>
        </DetailDrawerSection>

        {/* ── Entities (object graph) ───────────────────────────────── */}
        <DetailDrawerSection data-slot="dip-drawer-entities" title="Entities involved">
          <EntityGrid situation={s} />
        </DetailDrawerSection>

        {/* ── Detections combined — feed-style cards, oldest first ─── */}
        <DetailDrawerSection
          data-slot="dip-drawer-signals"
          title={`Detections combined (${events.length})`}
          action={<span className="text-2xs text-muted-foreground">Oldest first · select to view</span>}
        >
          <div className="space-y-2">
            {events.map((ev) => (
              <DetectionCard key={ev.id} event={ev} onOpen={() => onOpenEvent(ev)} />
            ))}
          </div>
        </DetailDrawerSection>
      </DetailDrawerBody>

      <DetailDrawerFooter data-slot="dip-drawer-footer">
        {footer ?? (
        <>
        <DetailDrawerFooterStart>
          {s.status === "open" && (
            <Button variant="ghost" size="sm" onClick={onDismiss}>
              Dismiss
            </Button>
          )}
          {s.status === "dismissed" && s.dismissal && (
            <span className="text-xs text-muted-foreground">
              Dismissed by {s.dismissal.by} · {s.dismissal.reason}
            </span>
          )}
        </DetailDrawerFooterStart>
        {s.status === "dismissed" ? (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={onRestore}>
            <RotateCcw className="size-3.5" />
            Restore
          </Button>
        ) : s.status === "escalated" ? (
          <Button size="sm" variant="outline" onClick={onViewCase}>
            View case →
          </Button>
        ) : (
          <>
            <Button size="sm" variant="outline" onClick={onLink}>
              Link existing case
            </Button>
            <Button size="sm" onClick={onEscalate}>
              Escalate new case
            </Button>
          </>
        )}
        </>
        )}
      </DetailDrawerFooter>
    </DetailDrawer>
  );
}
