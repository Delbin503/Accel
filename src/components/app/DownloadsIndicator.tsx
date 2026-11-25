import * as React from "react";
import { Download, Package, X } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { Progress } from "@accel/ui/components/ui/progress";
import { cn } from "@accel/ui/lib/utils";
import { formatBytes } from "@accel/ui/lib/formatters";
import { EXPIRES_MINUTES, isActive, useDownloadsStore, type DownloadJob } from "@/stores/useDownloadsStore";

/* Top-bar download button. A plain download icon; while an export runs, a
   ring around it fills with the overall progress, and a dot shows when an
   export is ready to download. The popover lists each export at its stage:
   waiting for a worker, retrieving footage, ready to download, downloading
   (with speed and time left), saved or cancelled. */

const R = 13;
const MB = 1024 * 1024;
const CIRC = 2 * Math.PI * R;

/** "28.0 MB", "4.51 GB" — two decimals for GB, matching the Recordings page. */
function size(mb: number): string {
  return formatBytes(mb * MB, mb >= 1024 ? 2 : 1);
}

/** "940 KB/s", "8.4 MB/s", "564 MB/s", "1.2 GB/s". */
function rate(mbps: number): string {
  if (mbps < 1) return `${Math.max(1, Math.round(mbps * 1024))} KB/s`;
  if (mbps < 1024) return `${mbps < 10 ? mbps.toFixed(1) : Math.round(mbps)} MB/s`;
  return `${(mbps / 1024).toFixed(1)} GB/s`;
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** "5 secs left", "12 mins left", "1 hr 5 mins left". */
function timeLeft(sec: number): string {
  if (sec < 60) return `${plural(Math.max(1, Math.ceil(sec)), "sec")} left`;
  if (sec < 3600) return `${plural(Math.ceil(sec / 60), "min")} left`;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return `${plural(h, "hr")}${m ? ` ${plural(m, "min")}` : ""} left`;
}

/** Re-renders every `ms` so "expires in" counts down while the list is open. */
function useNow(ms: number): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function DownloadItem({ job, now }: { job: DownloadJob; now: number }) {
  const download = useDownloadsStore((s) => s.download);
  const cancel = useDownloadsStore((s) => s.cancel);
  const n = job.files.length;
  const filesReady = job.status === "queued" ? 0 : Math.min(n, Math.floor((job.prepared / 100) * n));
  const pct = Math.round(job.status === "downloading" ? job.progress : job.prepared);
  const received = (job.totalMb * job.progress) / 100;

  const status: Record<DownloadJob["status"], string> = {
    queued: `Waiting for worker · ${filesReady}/${n} files`,
    preparing: `Retrieving footage · ${filesReady}/${n} files`,
    ready: `Ready to download · ${n}/${n} files`,
    downloading: `Downloading · ${plural(n, "file")}`,
    done: `Saved to your downloads · ${plural(n, "file")}`,
    cancelled: `Export cancelled · ${plural(n, "file")}`,
  };

  const corner =
    job.status === "preparing" || job.status === "downloading" ? `${pct}%`
    : job.status === "done" ? "Done"
    : job.status === "cancelled" ? "Cancelled"
    : null;

  const minutesLeft = job.expiresAt ? clamp(Math.ceil((job.expiresAt - now) / 60_000), 1, EXPIRES_MINUTES) : 0;

  return (
    <li data-slot="downloads-indicator-item" className="space-y-2 px-4 py-3">
      <div data-slot="downloads-indicator-item-header" className="flex items-center gap-2">
        <Package className={cn("size-4 shrink-0", job.status === "cancelled" ? "text-muted-foreground" : "text-primary-ink")} />
        <span data-slot="downloads-indicator-item-name" className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-foreground">
          {job.fileName}
        </span>
        {corner && (
          <span
            data-slot="downloads-indicator-item-status"
            className={cn(
              "shrink-0 font-mono text-xs font-semibold",
              job.status === "done" ? "text-success" : job.status === "cancelled" ? "text-muted-foreground" : "text-foreground"
            )}
          >
            {corner}
          </span>
        )}
      </div>

      <p data-slot="downloads-indicator-item-stage" className="text-2xs text-muted-foreground">{status[job.status]}</p>

      {isActive(job) && (
        <Progress
          data-slot="downloads-indicator-item-progress"
          value={job.status === "queued" ? 0 : pct}
          aria-label={`${job.fileName} progress`}
          className="h-1.5"
        />
      )}

      {job.status === "preparing" && (
        <p data-slot="downloads-indicator-item-meta" className="font-mono text-2xs text-muted-foreground">
          {size((job.totalMb * job.prepared) / 100)} received
        </p>
      )}

      {job.status === "downloading" && (
        <p data-slot="downloads-indicator-item-meta" className="font-mono text-2xs text-muted-foreground">
          {rate(job.speedMbps)} · {size(received)} of {size(job.totalMb)} ·{" "}
          {job.speedMbps > 0 ? timeLeft((job.totalMb - received) / job.speedMbps) : "estimating…"}
        </p>
      )}

      {job.status === "done" && (
        <p data-slot="downloads-indicator-item-meta" className="font-mono text-2xs text-muted-foreground">{size(job.totalMb)}</p>
      )}

      {job.status === "ready" && (
        <div data-slot="downloads-indicator-item-ready" className="flex items-center justify-between gap-3">
          <p data-slot="downloads-indicator-item-expiry" className="text-2xs text-muted-foreground">
            <span data-slot="downloads-indicator-item-size" className="font-mono">{size(job.totalMb)}</span> · expires in {plural(minutesLeft, "min")}
          </p>
          <Button data-slot="downloads-indicator-item-download" size="sm" className="gap-1.5" onClick={() => download(job.id)}>
            <Download className="size-3.5" />
            Download
          </Button>
        </div>
      )}

      {isActive(job) && (
        <Button
          data-slot="downloads-indicator-item-cancel"
          variant="ghost"
          size="sm"
          className="-ml-2 gap-1.5 text-muted-foreground"
          onClick={() => cancel(job.id)}
        >
          <X className="size-3.5" />
          {job.status === "downloading" ? "Cancel download" : "Cancel export"}
        </Button>
      )}
    </li>
  );
}

function DownloadList({ jobs }: { jobs: DownloadJob[] }) {
  const now = useNow(30_000);
  return (
    <ul data-slot="downloads-indicator-list" className="max-h-96 divide-y divide-border overflow-y-auto">
      {jobs.map((j) => (
        <DownloadItem key={j.id} job={j} now={now} />
      ))}
    </ul>
  );
}

export function DownloadsIndicator() {
  const jobs = useDownloadsStore((s) => s.jobs);
  const clearDone = useDownloadsStore((s) => s.clearDone);
  const active = jobs.filter(isActive);
  const busy = active.length > 0;
  const readyCount = jobs.filter((j) => j.status === "ready").length;
  const overall = busy
    ? active.reduce((s, j) => s + (j.status === "downloading" ? j.progress : j.status === "preparing" ? j.prepared : 0), 0) / active.length
    : 0;
  const label = [
    "Downloads",
    busy && `${Math.round(overall)}% complete`,
    readyCount > 0 && `${readyCount} ready to download`,
  ].filter(Boolean).join(", ");

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          data-slot="downloads-indicator"
          type="button"
          aria-label={label}
          className="relative flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {/* The progress ring only exists while something is in progress. */}
          {busy && (
            <svg data-slot="downloads-indicator-progress" viewBox="0 0 32 32" className="absolute inset-0 size-8 -rotate-90" aria-hidden="true">
              <circle cx="16" cy="16" r={R} fill="none" className="stroke-border" strokeWidth="2" />
              <circle
                cx="16"
                cy="16"
                r={R}
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={CIRC * (1 - overall / 100)}
                className="stroke-primary transition-[stroke-dashoffset] duration-[var(--duration-fast)]"
              />
            </svg>
          )}
          <Download className={cn("size-4", busy && "size-3.5 text-primary-ink")} />
          {readyCount > 0 && (
            <span data-slot="downloads-indicator-ready-dot" aria-hidden="true" className="absolute right-1 top-1 size-2 rounded-full bg-primary ring-2 ring-background" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent data-slot="downloads-indicator-content" align="end" className="w-96 max-w-[calc(100vw-2rem)] p-0">
        <div data-slot="downloads-indicator-header" className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <p data-slot="downloads-indicator-title" className="text-sm font-semibold text-foreground">Downloads</p>
          {jobs.some((j) => j.status === "done" || j.status === "cancelled") && (
            <Button data-slot="downloads-indicator-clear" variant="ghost" size="sm" className="h-6 px-2 text-xs text-muted-foreground" onClick={clearDone}>
              Clear finished
            </Button>
          )}
        </div>
        {jobs.length === 0 ? (
          <p data-slot="downloads-indicator-empty" className="px-4 py-6 text-center text-xs text-muted-foreground">
            No recordings to download yet. Export recordings and they will show here.
          </p>
        ) : (
          <DownloadList jobs={jobs} />
        )}
      </PopoverContent>
    </Popover>
  );
}
