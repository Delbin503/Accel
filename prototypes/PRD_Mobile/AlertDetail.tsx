import * as React from "react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Briefcase,
  Check,
  ChevronLeft,
  Clock,
  Ellipsis,
  MapPin,
  Pause,
  Play,
  Share2,
  ShieldCheck,
  Siren,
  Sparkles,
  TrendingUp,
  UserRoundPlus,
  Video,
  X,
} from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Progress } from "@accel/ui/components/ui/progress";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { CorroborationBadge, CorroborationPanel } from "../PRD_Detection_Intelligence/Corroboration";
import { PredictionCard } from "../PRD_Detection_Intelligence/Prediction";
import { RecommendationPanel } from "../PRD_Detection_Intelligence/Recommendation";
import { EntityGrid } from "../PRD_Detection_Intelligence/parts";
import { ALERTS, ASSIGNEES, DISMISS_REASONS, ME } from "./data";
import { useMobileStore } from "./store";
import { AppSheet, BIG, MediaThumb, ScreenHeader, SeverityBadge } from "./parts";
import { useDevice } from "./DeviceFrame";

type SheetKind = null | "more" | "assign" | "dismiss";

export function AlertDetail({
  alertId,
  onBack,
  onOpenCase,
  onRaise,
}: {
  alertId: string;
  onBack?: () => void;
  onOpenCase: (caseId: string) => void;
  onRaise: (alertId: string) => void;
}) {
  const a = ALERTS.find((x) => x.id === alertId);
  const meta = useMobileStore((s) => s.alerts[alertId]);
  const { acknowledge, dismiss, assignAlert, escalate } = useMobileStore.getState();
  const { layout } = useDevice();
  const compact = layout === "compact";
  const [sheet, setSheet] = React.useState<SheetKind>(null);
  const [clip, setClip] = React.useState<number | null>(null);

  /* Mock 30 s clip from the NVR: advances while playing. */
  React.useEffect(() => {
    if (clip === null || clip >= 100) return;
    const t = window.setTimeout(() => setClip((c) => (c === null ? c : Math.min(100, c + 2))), 120);
    return () => window.clearTimeout(t);
  }, [clip]);

  if (!a || !meta) return null;
  const sit = a.situation;
  const handled = meta.state !== "new";
  const dismissed = meta.state === "dismissed";

  const hero = (
    <MediaThumb src={a.image} alt={`Frame from ${a.cameras[0]}`} className={cn("w-full shrink-0", compact ? "aspect-[4/3]" : "aspect-video rounded-2xl")}>
      <span data-slot="mobile-alert-detail-scrim" className="absolute inset-0 bg-gradient-to-t from-scrim/80 via-transparent to-scrim/40" />
      {compact && onBack && (
        <Button
          variant="secondary"
          size="icon-lg"
          onClick={onBack}
          aria-label="Back to alerts"
          className="absolute top-[calc(var(--safe-top)+0.25rem)] left-3 size-10 rounded-full bg-scrim/60 text-media-foreground backdrop-blur hover:bg-scrim/80"
        >
          <ChevronLeft className="size-6" />
        </Button>
      )}
      <span data-slot="mobile-alert-detail-hero-bar" className="absolute inset-x-3 bottom-3 flex items-center gap-2">
        <Button
          variant="secondary"
          onClick={() => setClip((c) => (c === null || c >= 100 ? 0 : null))}
          className="h-9 rounded-full bg-scrim/60 px-3.5 text-sm text-media-foreground backdrop-blur hover:bg-scrim/80"
        >
          {clip !== null && clip < 100 ? <Pause className="size-4" /> : <Play className="size-4" />}
          {clip !== null && clip < 100 ? `0:${String(Math.round((clip / 100) * 30)).padStart(2, "0")} / 0:30` : "Play clip"}
        </Button>
        <span data-slot="mobile-alert-detail-camera" className="ml-auto inline-flex items-center gap-1 rounded-full bg-scrim/60 px-2.5 py-1 text-xs font-medium text-media-foreground backdrop-blur">
          <Video className="size-3.5" /> {a.cameras[0]}
          {a.cameras.length > 1 && ` +${a.cameras.length - 1}`}
        </span>
      </span>
      {clip !== null && <Progress value={clip} aria-label="Clip progress" className="absolute inset-x-0 bottom-0 h-1 rounded-none" />}
    </MediaThumb>
  );

  return (
    <div data-slot="mobile-alert-detail-page" className="flex h-full flex-col bg-background">
      {!compact && <ScreenHeader title={a.useCase} large={false} />}

      <div data-slot="mobile-alert-detail-page-scroll" className="min-h-0 flex-1 overflow-y-auto">
        {compact ? hero : <div data-slot="mobile-alert-detail-page-hero" className="px-5 pt-4">{hero}</div>}

        <div data-slot="mobile-alert-detail-page-body" className={cn("flex flex-col gap-5 py-4", compact ? "px-4" : "px-5")}>
          <div data-slot="mobile-alert-detail-page-headline" className="flex flex-col gap-2">
            {/* Same badges as the DIP drawer header: severity, use case, escalated. */}
            <div data-slot="mobile-alert-detail-page-badges" className="flex flex-wrap items-center gap-1.5">
              <SeverityBadge severity={a.severity} />
              <StatusBadge tone="neutral" dot={false}>{a.useCase}</StatusBadge>
              {sit.status === "escalated" && <StatusBadge tone="success">Escalated · {sit.caseId}</StatusBadge>}
            </div>
            <h2 data-slot="mobile-alert-detail-page-title" className="text-2xl leading-tight font-bold text-foreground">{a.title}</h2>
            <div data-slot="mobile-alert-detail-page-facts" className="flex flex-col gap-1 text-sm text-muted-foreground">
              <span data-slot="mobile-alert-detail-page-fact" className="inline-flex items-center gap-1.5"><MapPin className="size-4" /> {a.siteDisplay} · {a.areaDisplay} · {a.id}</span>
              <span data-slot="mobile-alert-detail-page-fact" className="inline-flex items-center gap-1.5"><Clock className="size-4" /> {a.dateDisplay}, from {a.startedAt} · developing {a.duration}</span>
            </div>
          </div>

          <HandledBanner meta={meta} onOpenCase={onOpenCase} />

          {/* The DIP drawer's sections, in its order. */}
          <DetailSection
            slot="why"
            icon={<Sparkles className="size-4 text-violet" />}
            title="Why this is flagged"
            badge={<StatusBadge tone="violet" dot={false}>{sit.summary ? "AI-generated" : "Rule-based · AI summary pending"}</StatusBadge>}
          >
            <div data-slot="mobile-alert-detail-page-why" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
              <p data-slot="mobile-alert-detail-page-summary-text" className="text-md leading-relaxed text-foreground">{sit.summary ?? sit.ruleSummary}</p>
              {!sit.summary && (
                <div data-slot="mobile-alert-detail-page-summary-pending" className="flex flex-col gap-1.5" aria-label="AI summary generating">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              )}
              <p data-slot="mobile-alert-detail-page-summary-note" className="text-xs text-muted-foreground">The AI explains. You decide.</p>
            </div>
          </DetailSection>

          <DetailSection slot="corroboration" icon={<ShieldCheck className="size-4 text-success" />} title="Corroboration" badge={<CorroborationBadge situation={sit} />}>
            <CorroborationPanel situation={sit} />
          </DetailSection>

          <DetailSection
            slot="prediction"
            icon={<TrendingUp className="size-4 text-violet" />}
            title="Prediction"
            badge={<StatusBadge tone="violet" dot={false}>AI-suggested · Beta</StatusBadge>}
          >
            <div data-slot="mobile-alert-detail-page-prediction" className="flex flex-col gap-4">
              <PredictionCard situation={sit} />
              <div data-slot="mobile-alert-detail-page-steps" className="flex flex-col gap-2">
                <p data-slot="mobile-alert-detail-page-steps-title" className="text-sm font-semibold text-foreground">Suggested next steps</p>
                {/* Ticks are shared with the DIP drawer on the desktop. */}
                <RecommendationPanel situation={sit} />
              </div>
            </div>
          </DetailSection>

          <DetailSection slot="entities" title="Entities involved">
            <EntityGrid situation={sit} />
          </DetailSection>

          <DetailSection slot="signals" title={`Detections combined (${sit.signals.length})`} badge={<span data-slot="mobile-alert-detail-page-signals-hint" className="text-xs text-muted-foreground">Oldest first</span>}>
            <ol data-slot="mobile-alert-detail-page-timeline" className="relative flex flex-col gap-4 border-l-2 border-border pl-4">
              {sit.signals.map((sig, i) => (
                <li key={`${sig.time}-${i}`} data-slot="mobile-alert-detail-page-signal" className="relative flex flex-col">
                  <span data-slot="mobile-alert-detail-page-signal-dot" className="absolute top-1.5 -left-[23px] size-3 rounded-full border-2 border-background bg-primary" />
                  <span data-slot="mobile-alert-detail-page-signal-label" className="text-md text-foreground">{sig.label}</span>
                  <span data-slot="mobile-alert-detail-page-signal-meta" className="text-sm text-muted-foreground tabular-nums">{sig.time} · {sig.camera} · {sig.model}</span>
                </li>
              ))}
            </ol>
          </DetailSection>
        </div>
      </div>

      {/* Thumb-zone action bar */}
      <div data-slot="mobile-alert-detail-page-actions" className="flex shrink-0 items-center gap-2 border-t border-border bg-background/90 px-4 pt-3 pb-[max(var(--safe-bottom),0.75rem)] backdrop-blur-xl">
        {meta.caseId ? (
          <Button onClick={() => onOpenCase(meta.caseId!)} className={cn(BIG, "flex-1")}>
            <Briefcase className="size-5" /> View case
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              disabled={handled}
              onClick={() => {
                acknowledge(a.id);
                toast.success("Acknowledged", { description: "Your team can see you're on it." });
              }}
              className={cn(BIG, "flex-1")}
            >
              <Check className="size-5" /> {handled ? (dismissed ? "Dismissed" : "Acknowledged") : "Acknowledge"}
            </Button>
            <Button disabled={dismissed} onClick={() => onRaise(a.id)} className={cn(BIG, "flex-1")}>
              <Briefcase className="size-5" /> Raise case
            </Button>
          </>
        )}
        <Button variant="outline" onClick={() => setSheet("more")} aria-label="More actions" className={cn(BIG, "w-12 shrink-0 px-0")}>
          <Ellipsis className="size-5" />
        </Button>
      </div>

      <AppSheet open={sheet === "more"} onOpenChange={(o) => !o && setSheet(null)} title="Alert actions" description={a.title}>
        <div data-slot="mobile-alert-detail-page-more" className="flex flex-col gap-1">
          <ActionRow icon={UserRoundPlus} label="Assign to someone" detail={meta.assignee ? `Now: ${meta.assignee}` : "Hand this alert to a teammate"} onClick={() => setSheet("assign")} />
          <ActionRow
            icon={Siren}
            label={meta.escalated ? "Escalated" : "Escalate to supervisor"}
            detail="Pages the on-call supervisor for this site"
            disabled={meta.escalated || dismissed}
            onClick={() => {
              escalate(a.id);
              setSheet(null);
              toast.success("Escalated", { description: `On-call supervisor for ${a.siteDisplay} paged.` });
            }}
          />
          <ActionRow
            icon={Share2}
            label="Share alert"
            detail="Copy a secure link for your organisation"
            onClick={() => {
              setSheet(null);
              toast.success("Link copied", { description: "Only people in your organisation can open it." });
            }}
          />
          <ActionRow icon={ArrowUpRight} label="Open on desktop" detail="Continue in the Detection Feed" onClick={() => { setSheet(null); toast("Sent to your desktop session"); }} />
          <ActionRow icon={X} label="Dismiss alert" detail="Tell DIP why — it learns from this" destructive disabled={dismissed || !!meta.caseId} onClick={() => setSheet("dismiss")} />
        </div>
      </AppSheet>

      <AppSheet open={sheet === "assign"} onOpenChange={(o) => !o && setSheet(null)} title="Assign to">
        <div data-slot="mobile-alert-detail-page-assignees" className="flex flex-col gap-1">
          {ASSIGNEES.map((p) => (
            <ItemButton
              key={p.id}
              selected={meta.assignee === p.name}
              onClick={() => {
                assignAlert(a.id, p.name);
                setSheet(null);
                toast.success(`Assigned to ${p.name === ME.name ? "you" : p.name}`);
              }}
              className="min-h-12 rounded-xl text-md"
            >
              <span data-slot="mobile-alert-detail-page-avatar" className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary-ink">{p.name[0]}</span>
              <span data-slot="mobile-alert-detail-page-assignee" className="flex-1">{p.name === ME.name ? `${p.name} (you)` : p.name}</span>
              {meta.assignee === p.name && <Check className="size-5 text-primary-ink" />}
            </ItemButton>
          ))}
        </div>
      </AppSheet>

      <AppSheet open={sheet === "dismiss"} onOpenChange={(o) => !o && setSheet(null)} title="Why dismiss it?" description="Your answer tunes how DIP scores similar situations.">
        <div data-slot="mobile-alert-detail-page-reasons" className="flex flex-col gap-1">
          {DISMISS_REASONS.map((r) => (
            <ItemButton
              key={r}
              onClick={() => {
                dismiss(a.id, r);
                setSheet(null);
                toast("Alert dismissed", { description: r });
                onBack?.();
              }}
              className="min-h-12 rounded-xl text-md"
            >
              {r}
            </ItemButton>
          ))}
        </div>
      </AppSheet>
    </div>
  );
}

/** One section of the detail screen: a heading (icon, title, badge on the right) over its content. */
function DetailSection({
  slot,
  icon,
  title,
  badge,
  children,
}: {
  slot: string;
  icon?: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section data-slot={`mobile-alert-detail-page-${slot}-section`} className="flex flex-col gap-2.5">
      <div data-slot="mobile-alert-detail-page-section-head" className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 data-slot="mobile-alert-detail-page-heading" className="flex flex-1 items-center gap-1.5 text-lg font-semibold text-foreground">
          {icon}
          {title}
        </h3>
        {badge}
      </div>
      {children}
    </section>
  );
}

function HandledBanner({ meta, onOpenCase }: { meta: ReturnType<typeof useMobileStore.getState>["alerts"][string]; onOpenCase: (id: string) => void }) {
  if (meta.caseId)
    return (
      <ItemButton variant="outline" onClick={() => onOpenCase(meta.caseId!)} className="rounded-2xl border-primary/30 bg-primary/10 p-3">
        <Briefcase className="size-5 text-primary-ink" />
        <span data-slot="mobile-alert-detail-page-case" className="flex min-w-0 flex-1 flex-col">
          <span data-slot="mobile-alert-detail-page-case-label" className="text-md font-semibold text-foreground">Linked to {meta.caseId}</span>
          <span data-slot="mobile-alert-detail-page-case-hint" className="text-sm text-muted-foreground">Open the case to follow up</span>
        </span>
        <ArrowUpRight className="size-4 text-muted-foreground" />
      </ItemButton>
    );
  if (meta.state === "new") return null;
  const text =
    meta.state === "dismissed"
      ? `Dismissed — ${meta.dismissReason}`
      : [meta.escalated && "Escalated to supervisor", meta.assignee && `Assigned to ${meta.assignee}`].filter(Boolean).join(" · ") || "You acknowledged this alert";
  return (
    <div data-slot="mobile-alert-detail-page-handled" className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium", meta.state === "dismissed" ? "bg-muted text-muted-foreground" : "bg-success/10 text-success")}>
      {meta.state === "dismissed" ? <X className="size-4" /> : <Check className="size-4" />}
      {text}
    </div>
  );
}

function ActionRow({
  icon: Icon,
  label,
  detail,
  onClick,
  destructive,
  disabled,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  detail: string;
  onClick: () => void;
  destructive?: boolean;
  disabled?: boolean;
}) {
  return (
    <ItemButton onClick={onClick} disabled={disabled} className="min-h-14 gap-3 rounded-xl">
      <span data-slot="mobile-action-row-icon" className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", destructive ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground")}>
        <Icon className="size-4" />
      </span>
      <span data-slot="mobile-action-row-text" className="flex min-w-0 flex-col">
        <span data-slot="mobile-action-row-label" className={cn("text-md font-medium", destructive ? "text-destructive" : "text-foreground")}>{label}</span>
        <span data-slot="mobile-action-row-detail" className="text-sm text-muted-foreground">{detail}</span>
      </span>
    </ItemButton>
  );
}
