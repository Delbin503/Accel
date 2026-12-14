import * as React from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@accel/ui/components/ui/button";
import { Progress } from "@accel/ui/components/ui/progress";
import { ItemButton } from "@accel/ui/components/ui/item";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { useNotificationsStore } from "@/stores/useNotificationsStore";
import { ANALYSIS_PATH, ANALYSIS_STAGES, analysisProgress, isAnalysisPath, useAnalysisRunStore, useAnalysisStatusShown } from "@/stores/useAnalysisRunStore";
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
    const onPage = isAnalysisPath(pathname);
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

  return { progress, run, onAnalysisPage: isAnalysisPath(pathname) };
}

/** Bottom-right card for a Run Analysis job running in the background, styled
 *  like the live detection pop-ups (coloured edge, status pill, title, mono
 *  footer, Hide). Clicking it opens the run. Hidden on the Run Analysis page
 *  itself, which shows the full progress screen. */
function AnalysisRunStatus({ name, progress, runId }: { name: string; progress: ReturnType<typeof analysisProgress>; runId: string }) {
  const navigate = useNavigate();
  const hideStatus = useAnalysisRunStore((s) => s.hideStatus);
  // Portalled: the top bar's backdrop blur would otherwise pin "fixed" to the bar.
  return createPortal(
    <div
      data-slot="analysis-run-status"
      role="status"
      aria-label={`Analysing ${name}, ${progress.pct}%`}
      className={cn(
        "fixed bottom-6 right-6 z-[var(--z-toast)] w-[340px] max-w-[calc(100vw-3rem)] overflow-hidden rounded-xl border border-border bg-card shadow-floating transition-colors hover:border-primary/40",
        "before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary",
        "animate-in fade-in-0 slide-in-from-bottom-2 duration-[var(--duration-normal)]"
      )}
    >
      <ItemButton
        data-slot="analysis-run-status-open"
        variant="plain"
        type="button"
        onClick={() => navigate(ANALYSIS_PATH)}
        aria-label={`Open the analysis of ${name}`}
        className="block w-full items-stretch gap-0 py-3 pl-4 pr-16 text-left text-inherit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span data-slot="analysis-run-status-head" className="flex items-center gap-2">
          <StatusBadge tone="primary" dot={false} className="gap-1">
            <LoaderCircle className="size-3 animate-spin" />
            Analysing
          </StatusBadge>
          <span data-slot="analysis-run-status-title" className="min-w-0 truncate text-sm font-semibold text-foreground">{name}</span>
        </span>
        <span data-slot="analysis-run-status-stage" className="mt-1.5 block truncate text-xs text-muted-foreground">{progress.label}</span>
        <Progress data-slot="analysis-run-status-bar" value={progress.pct} className="mt-2 h-1" aria-label="Analysis progress" />
        <span data-slot="analysis-run-status-meta" className="mt-1.5 flex items-center justify-between gap-2 font-mono text-2xs text-muted-foreground tabular-nums">
          <span data-slot="analysis-run-status-pct">{progress.pct}% · stage {progress.stage + 1} of {ANALYSIS_STAGES.length}</span>
          <span data-slot="analysis-run-status-left" className="shrink-0">~{progress.remainingSec}s left</span>
        </span>
      </ItemButton>
      <Button
        data-slot="analysis-run-status-hide"
        variant="ghost"
        size="xs"
        type="button"
        aria-label="Hide (the analysis keeps running)"
        onClick={() => hideStatus(runId)}
        className="absolute right-2 top-2 h-6 px-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        Hide
      </Button>
    </div>,
    document.body
  );
}

export function NotificationsBell({ className }: NotificationsBellProps) {
  const [open, setOpen] = React.useState(false);
  const unreadCount = useNotificationsStore((s) => s.items.filter((n) => !n.read).length);
  const { progress, run } = useBackgroundAnalysis();
  const statusShown = useAnalysisStatusShown();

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

      {progress && run && statusShown && <AnalysisRunStatus name={run.name} progress={progress} runId={run.id} />}
    </>
  );
}
