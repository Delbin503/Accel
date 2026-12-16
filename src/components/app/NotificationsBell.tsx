import * as React from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { Activity, Bell, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@accel/ui/components/ui/button";
import { Progress } from "@accel/ui/components/ui/progress";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { useNotificationsStore } from "@/stores/useNotificationsStore";
import { ANALYSIS_PATH, ANALYSIS_STAGES, analysisProgress, isAnalysisPath, useAnalysisRunStore, useAnalysisStatusShown } from "@/stores/useAnalysisRunStore";
import { DEPLOY_MODELS_PATH, DEPLOY_STAGES, deployProgress, useDeployRunStore, useDeployStatusShown } from "@/stores/useDeployRunStore";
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

/** Ticks while a model deploy rolls out; returns its progress. When the time
 *  is up it finishes the deploy once — toast plus a notification — on
 *  whichever page the user is on. */
function useBackgroundDeploy() {
  const run = useDeployRunStore((s) => s.run);
  const finish = useDeployRunStore((s) => s.finish);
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

  const progress = run && running ? deployProgress(run, now) : null;

  React.useEffect(() => {
    if (!progress?.done) return;
    const r = finish();
    if (!r) return;
    // Kept short: model name as the title, one line of detail, a one-word action.
    const cams = `${r.cameras} camera${r.cameras === 1 ? "" : "s"}`;
    const description = [cams, r.doneDescription].filter(Boolean).join(" · ");
    const onPage = pathname.endsWith("/deployment");
    toast.success(`${r.modelName} deployed`, {
      description,
      duration: 8000,
      action: onPage ? undefined : { label: "View", onClick: () => navigate(DEPLOY_MODELS_PATH) },
    });
    addNotification({ kind: "system", title: `${r.modelName} deployed to ${cams}`, description: r.doneDescription || "Its cameras are now running it.", href: DEPLOY_MODELS_PATH });
  }, [progress?.done, finish, addNotification, navigate, pathname]);

  return { progress, run };
}

/** One background job, as the bottom-right card and the top-bar menu show it. */
interface JobView {
  kind: "analysis" | "deploy";
  name: string;
  /** Stage line, e.g. "Packaging the model bundle… · 2 cameras". */
  stage: string;
  pct: number;
  stageNo: number;
  stages: number;
  remainingSec: number;
  href: string;
}

const JOB_STYLE = {
  analysis: { verb: "Analysing", tone: "primary", bar: "", open: "Open the analysis of", hide: "Hide (the analysis keeps running)" },
  deploy: { verb: "Deploying", tone: "primary", bar: "", open: "Open in Model Deployment:", hide: "Hide (the deploy keeps going)" },
} as const;

/** Stage, progress bar and timing — shared by the card and the menu row. */
function JobProgress({ job }: { job: JobView }) {
  const s = JOB_STYLE[job.kind];
  return (
    <>
      <span data-slot="job-progress-stage" className="block truncate text-xs text-muted-foreground">{job.stage}</span>
      <Progress data-slot="job-progress-bar" value={job.pct} className={cn("mt-2 h-1", s.bar)} aria-label={`${s.verb} progress`} />
      <span data-slot="job-progress-meta" className="mt-1.5 flex items-center justify-between gap-2 font-mono text-2xs text-muted-foreground tabular-nums">
        <span data-slot="job-progress-pct">{job.pct}% · stage {job.stageNo} of {job.stages}</span>
        <span data-slot="job-progress-left" className="shrink-0">~{job.remainingSec}s left</span>
      </span>
    </>
  );
}

/** Bottom-right card for a job running in the background (Run Analysis, or a
 *  model deploy). Clicking it opens the job's page; Hide tucks it into the
 *  top-bar jobs menu, and the job keeps going. */
function JobStatusCard({ job, onHide }: { job: JobView; onHide: () => void }) {
  const navigate = useNavigate();
  const s = JOB_STYLE[job.kind];
  return (
    <div
      data-slot="job-status-card"
      role="status"
      aria-label={`${s.verb} ${job.name}, ${job.pct}%`}
      className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-floating animate-in fade-in-0 slide-in-from-bottom-2 duration-[var(--duration-normal)]"
    >
      <div data-slot="job-status-card-head" className="flex items-center gap-2 py-2 pl-4 pr-2">
        <StatusBadge tone={s.tone} dot={false} className="shrink-0 gap-1">
          <LoaderCircle className="size-3 animate-spin" />
          {s.verb}
        </StatusBadge>
        <span data-slot="job-status-card-title" className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{job.name}</span>
        <Button variant="ghost" size="xs" type="button" aria-label={s.hide} onClick={onHide}
          className="h-6 shrink-0 px-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
          Hide
        </Button>
      </div>
      <ItemButton
        variant="plain"
        type="button"
        onClick={() => navigate(job.href)}
        aria-label={`${s.open} ${job.name}`}
        className="block w-full items-stretch gap-0 px-4 pb-3 text-left text-inherit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <JobProgress job={job} />
      </ItemButton>
    </div>
  );
}

/* Top-bar jobs button — shows once a running job's card is hidden, like the
   Downloads button: a ring fills with the progress, and the menu lists each
   job; clicking one opens its page. */
const RING_R = 13;
const RING_C = 2 * Math.PI * RING_R;

function JobsIndicator({ jobs }: { jobs: JobView[] }) {
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);
  const overall = jobs.reduce((n, j) => n + j.pct, 0) / Math.max(1, jobs.length);
  const label = `Background jobs: ${jobs.map((j) => `${JOB_STYLE[j.kind].verb.toLowerCase()} ${j.name}, ${j.pct}%`).join("; ")}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button data-slot="jobs-indicator" variant="ghost" size="icon" aria-label={label}
          className="relative text-muted-foreground hover:text-foreground">
          <svg data-slot="jobs-indicator-progress" viewBox="0 0 32 32" className="absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 -rotate-90" aria-hidden="true">
            <circle data-slot="jobs-indicator-track" cx="16" cy="16" r={RING_R} fill="none" className="stroke-border" strokeWidth="2" />
            <circle data-slot="jobs-indicator-fill" cx="16" cy="16" r={RING_R} fill="none" strokeWidth="2" strokeLinecap="round"
              strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - overall / 100)}
              className="stroke-primary transition-[stroke-dashoffset] duration-[var(--duration-fast)]" />
          </svg>
          {/* One icon and one orange ring for every job; the menu tells them apart. */}
          <Activity className="size-3.5 text-primary-ink" />
          {jobs.length > 1 && (
            <span data-slot="jobs-indicator-count" className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-fill px-1 text-3xs font-bold text-primary-foreground">
              {jobs.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent data-slot="jobs-indicator-content" align="end" className="w-96 max-w-[calc(100vw-2rem)] p-0">
        <div data-slot="jobs-indicator-header" className="border-b border-border px-4 py-2.5">
          <p data-slot="jobs-indicator-title" className="text-sm font-semibold text-foreground">Running in the background</p>
        </div>
        <ul data-slot="jobs-indicator-list" className="divide-y divide-border">
          {jobs.map((j) => {
            const s = JOB_STYLE[j.kind];
            return (
              <li data-slot="jobs-indicator-item" key={j.kind}>
                {/* The whole row opens the job's page. */}
                <ItemButton
                  variant="plain"
                  type="button"
                  onClick={() => { setOpen(false); navigate(j.href); }}
                  aria-label={`${s.open} ${j.name}`}
                  className="block w-full items-stretch gap-0 px-4 py-3 text-left text-inherit hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span data-slot="jobs-indicator-item-head" className="mb-1.5 flex items-center gap-2">
                    <StatusBadge tone={s.tone} dot={false} className="shrink-0 gap-1">
                      <LoaderCircle className="size-3 animate-spin" />
                      {s.verb}
                    </StatusBadge>
                    <span data-slot="jobs-indicator-item-name" className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{j.name}</span>
                  </span>
                  <JobProgress job={j} />
                </ItemButton>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function NotificationsBell({ className }: NotificationsBellProps) {
  const [open, setOpen] = React.useState(false);
  const unreadCount = useNotificationsStore((s) => s.items.filter((n) => !n.read).length);
  const { progress, run } = useBackgroundAnalysis();
  const statusShown = useAnalysisStatusShown();
  const deploy = useBackgroundDeploy();
  const deployShown = useDeployStatusShown();
  const analysisHidden = useAnalysisRunStore((s) => !!s.run && s.statusHiddenFor === s.run.id);
  const deployHidden = useDeployRunStore((s) => !!s.run && s.statusHiddenFor === s.run.id);
  const hideAnalysis = useAnalysisRunStore((s) => s.hideStatus);
  const hideDeploy = useDeployRunStore((s) => s.hideStatus);

  const analysisJob: JobView | null = progress && run ? {
    kind: "analysis", name: run.name, stage: progress.label, pct: progress.pct,
    stageNo: progress.stage + 1, stages: ANALYSIS_STAGES.length, remainingSec: progress.remainingSec, href: ANALYSIS_PATH,
  } : null;
  const deployJob: JobView | null = deploy.progress && deploy.run ? {
    kind: "deploy", name: deploy.run.modelName,
    stage: `${deploy.progress.label} · ${deploy.run.cameras} camera${deploy.run.cameras === 1 ? "" : "s"}`,
    pct: deploy.progress.pct, stageNo: deploy.progress.stage + 1, stages: DEPLOY_STAGES.length,
    remainingSec: deploy.progress.remainingSec, href: DEPLOY_MODELS_PATH,
  } : null;
  const showAnalysis = !!(analysisJob && statusShown);
  const showDeploy = !!(deployJob && deployShown);
  // Hidden cards move to the top bar until their job finishes.
  const tucked = [deployHidden && deployJob, analysisHidden && analysisJob].filter((j): j is JobView => !!j);

  return (
    <>
      {tucked.length > 0 && (
        <JobsIndicator jobs={tucked} />
      )}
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

      {/* Background jobs share the bottom-right corner, newest on top.
          Portalled: the top bar's backdrop blur would otherwise pin "fixed" to the bar. */}
      {(showAnalysis || showDeploy) &&
        createPortal(
          <div data-slot="notifications-bell-job-stack" className="fixed bottom-6 right-6 z-[var(--z-toast)] flex w-[340px] max-w-[calc(100vw-3rem)] flex-col gap-2">
            {showDeploy && deployJob && deploy.run && (
              <JobStatusCard job={deployJob} onHide={() => deploy.run && hideDeploy(deploy.run.id)} />
            )}
            {showAnalysis && analysisJob && run && <JobStatusCard job={analysisJob} onHide={() => hideAnalysis(run.id)} />}
          </div>,
          document.body
        )}
    </>
  );
}
