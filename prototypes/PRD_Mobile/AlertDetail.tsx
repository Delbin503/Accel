import * as React from "react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Briefcase,
  Check,
  ChevronLeft,
  Clock,
  FolderPlus,
  Link2,
  MapPin,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Video,
  X,
} from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Label } from "@accel/ui/components/ui/label";
import { Textarea } from "@accel/ui/components/ui/textarea";
import { Progress } from "@accel/ui/components/ui/progress";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { CorroborationBadge, CorroborationPanel } from "../PRD_Detection_Intelligence/Corroboration";
import { PredictionCard } from "../PRD_Detection_Intelligence/Prediction";
import { RecommendationPanel } from "../PRD_Detection_Intelligence/Recommendation";
import { EntityGrid } from "../PRD_Detection_Intelligence/parts";
import { signalEvents } from "../PRD_Detection_Intelligence/helpers";
import type { DetectionEvent } from "@/types/detection";
import { ALERTS, CASE_STATUS_LABEL, DISMISS_REASONS } from "./data";
import { useMobileStore } from "./store";
import { AppSheet, BIG, DetectionRow, DetectionSheet, MediaThumb, PickDropdown, ScreenHeader, SeverityBadge, UpdateCaseMenu } from "./parts";
import { useDevice } from "./DeviceFrame";

/* "update" / "link" / "dismiss" follow the Detection Feed: Update Case → Escalate New Case or
   Link Existing Case, and "Dismiss as False Positive" with the same reasons. */
type SheetKind = null | "link" | "dismiss" | "event";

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
  const { dismiss, linkCase } = useMobileStore.getState();
  const cases = useMobileStore((s) => s.cases);
  const { layout } = useDevice();
  const compact = layout === "compact";
  const [sheet, setSheet] = React.useState<SheetKind>(null);
  const [openEvent, setOpenEvent] = React.useState<DetectionEvent | null>(null);
  const [clip, setClip] = React.useState<number | null>(null);
  const [linkQuery, setLinkQuery] = React.useState("");
  const [linkPick, setLinkPick] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState(DISMISS_REASONS[0].id);
  const [dismissNotes, setDismissNotes] = React.useState("");

  /* Mock 30 s clip from the NVR: advances while playing. */
  React.useEffect(() => {
    if (clip === null || clip >= 100) return;
    const t = window.setTimeout(() => setClip((c) => (c === null ? c : Math.min(100, c + 2))), 120);
    return () => window.clearTimeout(t);
  }, [clip]);

  if (!a || !meta) return null;
  const sit = a.situation;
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
          <div data-slot="mobile-alert-detail-page-headline" className="flex flex-col gap-2 border-b border-border pb-4">
            {/* Same badges as the DIP drawer header: severity, use case, escalated. */}
            <div data-slot="mobile-alert-detail-page-badges" className="flex flex-wrap items-center gap-1.5">
              <SeverityBadge severity={a.severity} />
              <StatusBadge tone="neutral" dot={false}>{a.useCase}</StatusBadge>
              {sit.status === "escalated" && <StatusBadge tone="success">Escalated · {sit.caseId}</StatusBadge>}
            </div>
            <h2 data-slot="mobile-alert-detail-page-title" className="text-xl leading-snug font-bold text-foreground">{a.title}</h2>
            <div data-slot="mobile-alert-detail-page-facts" className="flex flex-col gap-1.5 text-sm text-muted-foreground">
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
            <CorroborationPanel situation={sit} showNote={false} />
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
                <p data-slot="mobile-alert-detail-page-steps-title" className="text-md font-semibold text-foreground">Suggested next steps</p>
                {/* Ticks are shared with the DIP drawer on the desktop. */}
                <RecommendationPanel situation={sit} showNote={false} />
              </div>
            </div>
          </DetailSection>

          <DetailSection slot="entities" title="Entities involved">
            {/* One column on the phone: each entity reads top to bottom. */}
            <EntityGrid situation={sit} className="sm:grid-cols-1" />
          </DetailSection>

          {/* The DIP drawer's detections, as the Alerts list's cards (no thumbnail). */}
          <DetailSection slot="signals" title={`Detections combined (${sit.signals.length})`} badge={<span data-slot="mobile-alert-detail-page-signals-hint" className="text-xs text-muted-foreground">Oldest first · tap to view</span>}>
            <div data-slot="mobile-alert-detail-page-detections" className="flex flex-col gap-2">
              {signalEvents(sit).map((ev) => (
                <DetectionRow key={ev.id} event={ev} onOpen={() => { setOpenEvent(ev); setSheet("event"); }} />
              ))}
            </div>
          </DetailSection>
        </div>
      </div>

      {/* Thumb-zone action bar */}
      <div data-slot="mobile-alert-detail-page-actions" className="flex shrink-0 items-center gap-2 border-t border-border bg-background/90 px-4 pt-3 pb-[max(var(--safe-bottom),0.75rem)] backdrop-blur-xl">
        {/* Two actions only: Update Case (escalate or link, the desktop menu) and Dismiss (false positive). */}
        {meta.caseId ? (
          <Button onClick={() => onOpenCase(meta.caseId!)} className={cn(BIG, "flex-1")}>
            <Briefcase className="size-5" /> View case
          </Button>
        ) : (
          <UpdateCaseMenu
            disabled={dismissed}
            className="flex-1"
            groups={[{
              items: [
                { icon: FolderPlus, label: "Escalate New Case", onSelect: () => onRaise(a.id) },
                { icon: Link2, label: "Link Existing Case", onSelect: () => { setLinkQuery(""); setLinkPick(null); setSheet("link"); } },
              ],
            }]}
          />
        )}
        <Button
          variant="outline"
          disabled={dismissed || !!meta.caseId}
          onClick={() => { setReason(DISMISS_REASONS[0].id); setDismissNotes(""); setSheet("dismiss"); }}
          className={cn(BIG, "flex-1 text-destructive hover:text-destructive")}
        >
          <X className="size-5" /> {dismissed ? "Dismissed" : "Dismiss"}
        </Button>
      </div>

      <DetectionSheet event={sheet === "event" ? openEvent : null} onClose={() => setSheet(null)} />

      <AppSheet
        open={sheet === "link"}
        onOpenChange={(o) => !o && setSheet(null)}
        title="Link to Incident Case"
        footer={
          <Button
            disabled={!linkPick}
            onClick={() => {
              if (!linkPick) return;
              linkCase(a.id, linkPick);
              setSheet(null);
              toast.success(`Linked to ${linkPick}`, { description: `${a.id} is now part of the case.` });
            }}
            className={cn(BIG, "w-full")}
          >
            Link to Case
          </Button>
        }
      >
        {(() => {
          const eligible = cases.filter((c) => c.site === a.site && c.status !== "closed");
          const q = linkQuery.trim().toLowerCase();
          const shown = q ? eligible.filter((c) => [c.id, c.title, c.assignedTo.name].some((t) => t.toLowerCase().includes(q))) : eligible;
          return (
            <div data-slot="mobile-alert-detail-page-link" className="flex flex-col gap-4">
              <p data-slot="mobile-alert-detail-page-link-intro" className="text-sm leading-relaxed text-muted-foreground">
                Link <strong className="text-foreground">{a.id}</strong> to an open case at <strong className="text-foreground">{a.siteDisplay}</strong>. Only cases from the same site are shown.
              </p>
              {eligible.length === 0 ? (
                <p data-slot="mobile-alert-detail-page-link-empty" className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
                  No open cases at {a.siteDisplay}. Escalate to create one instead.
                </p>
              ) : (
                <>
                  <div data-slot="mobile-alert-detail-page-link-search" className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input value={linkQuery} onChange={(e) => setLinkQuery(e.target.value)} placeholder="Search by case ID, title, or owner…" aria-label="Search cases" className="h-12 rounded-xl pl-9 text-md" />
                  </div>
                  {shown.length === 0 ? (
                    <p data-slot="mobile-alert-detail-page-link-none" className="py-6 text-center text-sm text-muted-foreground">No cases match “{linkQuery}”.</p>
                  ) : (
                    <div data-slot="mobile-alert-detail-page-link-list" role="listbox" aria-label="Open cases" className="flex flex-col gap-1">
                      {shown.map((c) => {
                        const on = linkPick === c.id;
                        return (
                          <ItemButton key={c.id} role="option" aria-selected={on} selected={on} onClick={() => setLinkPick(on ? null : c.id)} className="min-h-14 items-start gap-3 rounded-xl px-3 py-3">
                            <span data-slot="mobile-alert-detail-page-link-body" className="min-w-0 flex-1">
                              <span data-slot="mobile-alert-detail-page-link-head" className="flex items-center justify-between gap-2">
                                <span data-slot="mobile-alert-detail-page-link-title" className={cn("truncate text-md font-medium", on ? "text-primary-ink" : "text-foreground")}>{c.title}</span>
                                <SeverityBadge severity={c.severity} />
                              </span>
                              <span data-slot="mobile-alert-detail-page-link-meta" className="mt-1 block font-mono text-xs text-muted-foreground">
                                {c.id} · {CASE_STATUS_LABEL[c.status]} · {c.assignedTo.name} · {c.incidentIds.length} incident{c.incidentIds.length === 1 ? "" : "s"}
                              </span>
                            </span>
                            {on && <Check className="mt-0.5 size-5 shrink-0 text-primary-ink" />}
                          </ItemButton>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })()}
      </AppSheet>

      <AppSheet
        open={sheet === "dismiss"}
        onOpenChange={(o) => !o && setSheet(null)}
        title="Dismiss as False Positive"
        footer={
          <Button
            variant="destructive"
            onClick={() => {
              const label = DISMISS_REASONS.find((r) => r.id === reason)?.label ?? reason;
              dismiss(a.id, label);
              setSheet(null);
              toast("Alert dismissed", { description: label });
              onBack?.();
            }}
            className={cn(BIG, "w-full")}
          >
            Dismiss Event
          </Button>
        }
      >
        <div data-slot="mobile-alert-detail-page-dismiss" className="flex flex-col gap-5">
          <p data-slot="mobile-alert-detail-page-dismiss-intro" className="text-sm leading-relaxed text-muted-foreground">
            Are you sure you want to dismiss <strong className="text-foreground">{a.id}</strong>? Your reason retrains{" "}
            <strong className="text-foreground">{sit.signals[0]?.model ?? "the detection model"}</strong>.
          </p>
          <div data-slot="mobile-alert-detail-page-dismiss-reason" className="flex flex-col gap-1.5">
            <Label htmlFor="dismiss-reason" className="text-md">Why is this a false positive?</Label>
            <PickDropdown
              id="dismiss-reason"
              ariaLabel="Why is this a false positive?"
              value={reason}
              onChange={setReason}
              options={DISMISS_REASONS.map((r) => ({ value: r.id, label: r.label, description: r.description }))}
            />
          </div>
          <div data-slot="mobile-alert-detail-page-dismiss-notes" className="flex flex-col gap-1.5">
            <Label htmlFor="dismiss-notes" className="text-md">Notes (Optional)</Label>
            <Textarea
              id="dismiss-notes"
              value={dismissNotes}
              onChange={(e) => setDismissNotes(e.target.value)}
              placeholder="Add details — helps the model team understand the context..."
              rows={3}
              className="rounded-xl text-md"
            />
          </div>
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
        <h3 data-slot="mobile-alert-detail-page-heading" className="flex flex-1 items-center gap-1.5 text-md font-semibold text-foreground">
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

