import * as React from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@accel/ui/components/ui/button";
import { Progress } from "@accel/ui/components/ui/progress";
import { useNotificationsStore } from "@/stores/useNotificationsStore";
import { ANALYSIS_PATH, ANALYSIS_STAGES, analysisProgress, useAnalysisRunStore } from "@/stores/useAnalysisRunStore";
import { NotificationsDrawer } from "@/components/app/NotificationsDrawer";
import { cn } from "@accel/ui/lib/utils";

interface NotificationsBellProps {
  className?: string;
}


/** Ticks while a background analysis runs; returns its progress. When the
 *  time is up it finishes the run once — toast plus a notification — on
 *  whichever page the user is on. */
function useBackgroundAnalysis() {
  const run = useAnalysisRunStore((s) => s.run);
  const finish = useAnalysisRunStore((s) => s.finish);
  const addNotification = useNotificationsStore((s) => s.add);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const running = run?.status === "running";
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [running]);

  const progress = run && running ? analysisProgress(run, now) : null;

  React.useEffect(() => {
    if (!progress?.done) return;
    const r = finish();
    if (!r) return;
    const { tone, title, description } = r.outcome;
    const onPage = pathname.startsWith(ANALYSIS_PATH);
    const opts = {
      description,
      duration: 8000,
      action: onPage ? undefined : { label: "View results", onClick: () => navigate(ANALYSIS_PATH) },
    };
    if (tone === "success") toast.success(title, opts);
    else if (tone === "error") toast.error(title, opts);
    else toast.warning(title, opts);
    addNotification({ kind: "system", title, description, href: ANALYSIS_PATH });
  }, [progress?.done, finish, addNotification, navigate, pathname]);

  return { progress, run, onAnalysisPage: pathname.startsWith(ANALYSIS_PATH) };
}

/** Bottom-right card for a Run Analysis job running in the background. Hidden
 *  on the Run Analysis page itself, which shows the full progress screen. */
function AnalysisRunStatus({ name, progress, runId }: { name: string; progress: ReturnType<typeof analysisProgress>; runId: string }) {
  const navigate = useNavigate();
  const [hiddenFor, setHiddenFor] = React.useState<string | null>(null);
  if (hiddenFor === runId) return null;
  // Portalled: the top bar's backdrop blur would otherwise pin "fixed" to the bar.
  return createPortal(
    <div
      data-slot="analysis-run-status"
      role="status"
      aria-label={`Analysing ${name}, ${progress.pct}%`}
      className="fixed bottom-4 right-4 z-[var(--z-toast)] w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-3 shadow-floating"
    >
      <div data-slot="analysis-run-status-head" className="flex items-start gap-3">
        <div data-slot="analysis-run-status-icon" className="flex size-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-ink">
          <LoaderCircle className="size-4 animate-spin" />
        </div>
        <div data-slot="analysis-run-status-body" className="min-w-0 flex-1">
          <p data-slot="analysis-run-status-title" className="truncate text-sm font-semibold text-foreground">Analysing “{name}”</p>
          <p data-slot="analysis-run-status-stage" className="truncate text-xs text-muted-foreground">{progress.label}</p>
        </div>
        <Button data-slot="analysis-run-status-view" variant="link" size="sm" className="h-auto flex-shrink-0 p-0 text-xs font-semibold" onClick={() => navigate(ANALYSIS_PATH)}>
          View
        </Button>
        <Button
          data-slot="analysis-run-status-hide"
          variant="ghost"
          size="icon-xs"
          className="-mr-1 -mt-0.5 flex-shrink-0 text-muted-foreground"
          aria-label="Hide (the analysis keeps running)"
          onClick={() => setHiddenFor(runId)}
        >
          <X className="size-3.5" />
        </Button>
      </div>
      <Progress data-slot="analysis-run-status-bar" value={progress.pct} className="mt-2.5 h-1.5" aria-label="Analysis progress" />
      <div data-slot="analysis-run-status-meta" className="mt-1.5 flex justify-between font-mono text-2xs text-muted-foreground tabular-nums">
        <span data-slot="analysis-run-status-pct">{progress.pct}% · stage {progress.stage + 1} of {ANALYSIS_STAGES.length}</span>
        <span data-slot="analysis-run-status-left">~{progress.remainingSec}s left</span>
      </div>
    </div>,
    document.body
  );
}

export function NotificationsBell({ className }: NotificationsBellProps) {
  const [open, setOpen] = React.useState(false);
  const unreadCount = useNotificationsStore((s) => s.items.filter((n) => !n.read).length);
  const { progress, run, onAnalysisPage } = useBackgroundAnalysis();

  return (
    <>
      <Button
        data-slot="notifications-bell"
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        className={cn("relative text-muted-foreground hover:text-foreground", className)}
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Open notifications"}
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span data-slot="notifications-bell-count" className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-3xs font-bold text-destructive-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      <NotificationsDrawer open={open} onClose={() => setOpen(false)} />

      {progress && run && !onAnalysisPage && <AnalysisRunStatus name={run.name} progress={progress} runId={run.id} />}
    </>
  );
}
