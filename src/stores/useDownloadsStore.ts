import { create } from "zustand";
import { buildZip, saveBlob } from "@/lib/zip";

/* Exports the user has started, shown by the download indicator in the top
   bar. Client state shared between distant components (the Recordings page
   starts one, the header shows it), so it lives here rather than in a page.

   An export goes through the same stages a real one would: it waits for a
   worker, the worker retrieves the footage and packs the archive, the archive
   waits on the server until the user downloads it, then it transfers. There
   is no footage behind the prototype, so each stage is simulated with timing
   set by the archive's size, and the file that lands is a zip holding a
   manifest of what the real archive would contain. */

export interface DownloadFile {
  name: string;
  size: string;
}

export type DownloadStatus = "queued" | "preparing" | "ready" | "downloading" | "done" | "cancelled";

export interface DownloadJob {
  id: string;
  /** e.g. "REC-0005.zip" */
  fileName: string;
  files: DownloadFile[];
  totalMb: number;
  status: DownloadStatus;
  /** Retrieving and packing the footage on the server, 0–100. */
  prepared: number;
  /** Transfer to this computer, 0–100. */
  progress: number;
  /** Current transfer rate in MB/s, smoothed so the time left doesn't jump. */
  speedMbps: number;
  queuedAt: number;
  /** When the current stage began, and when progress was last moved. Progress
      follows the clock, not the tick count, so a throttled background tab
      neither slows the export nor skews the time left. */
  stageStartedAt: number;
  updatedAt: number;
  /** When the packed archive stops being kept on the server. */
  expiresAt: number | null;
}

interface DownloadsState {
  jobs: DownloadJob[];
  start: (job: Pick<DownloadJob, "fileName" | "files" | "totalMb">) => void;
  /** Starts transferring an export that is ready. */
  download: (id: string) => void;
  /** Stops an export that is waiting, being prepared or transferring. */
  cancel: (id: string) => void;
  /** Drops finished and cancelled downloads from the list. */
  clearDone: () => void;
}

const TICK_MS = 200;
/** How long a new export waits before a worker picks it up. */
const QUEUE_MS = 1200;
/** How long a packed archive stays on the server. */
export const EXPIRES_MINUTES = 60;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
// Fast enough to watch, slow enough to see each stage.
const prepareSeconds = (mb: number) => clamp(mb / 800, 2.5, 7);
const transferSeconds = (mb: number) => clamp(mb / 500, 4, 12);

const ACTIVE: DownloadStatus[] = ["queued", "preparing", "downloading"];
export const isActive = (job: DownloadJob) => ACTIVE.includes(job.status);

function manifest(job: DownloadJob): string {
  return [
    `Accel recordings export — ${job.fileName}`,
    `Exported ${new Date().toLocaleString()}`,
    "",
    ...job.files.map((f) => `${f.name}\t${f.size}`),
    "",
    "Prototype archive: the footage files listed above are not included.",
  ].join("\n");
}

let seq = 0;
let timer: ReturnType<typeof setInterval> | null = null;

export const useDownloadsStore = create<DownloadsState>((set, get) => {
  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function tick() {
    const now = Date.now();
    const finished: DownloadJob[] = [];
    // One worker: an export waits until the one ahead of it has been packed.
    let workerBusy = get().jobs.some((j) => j.status === "preparing");

    const jobs = get().jobs.map((j): DownloadJob => {
      if (j.status === "queued") {
        if (workerBusy || now - j.queuedAt < QUEUE_MS) return j;
        workerBusy = true;
        return { ...j, status: "preparing", stageStartedAt: now, updatedAt: now };
      }
      if (j.status === "preparing") {
        const prepared = Math.min(100, ((now - j.stageStartedAt) / (prepareSeconds(j.totalMb) * 1000)) * 100);
        if (prepared < 100) return { ...j, prepared, updatedAt: now };
        return { ...j, prepared: 100, status: "ready", updatedAt: now, expiresAt: now + EXPIRES_MINUTES * 60_000 };
      }
      if (j.status === "downloading") {
        const elapsed = Math.max(0, (now - j.updatedAt) / 1000);
        const base = j.totalMb / transferSeconds(j.totalMb);
        const sample = base * (0.7 + Math.random() * 0.6);
        const speedMbps = j.speedMbps > 0 ? j.speedMbps * 0.7 + sample * 0.3 : sample;
        const progress = j.totalMb > 0 ? Math.min(100, j.progress + ((speedMbps * elapsed) / j.totalMb) * 100) : 100;
        if (progress < 100) return { ...j, progress, speedMbps, updatedAt: now };
        const done: DownloadJob = { ...j, progress: 100, speedMbps, status: "done", updatedAt: now };
        finished.push(done);
        return done;
      }
      return j;
    });

    set({ jobs });
    for (const job of finished) saveBlob(buildZip([{ name: "MANIFEST.txt", text: manifest(job) }]), job.fileName);
    if (!jobs.some(isActive)) stop();
  }

  function ensureTicking() {
    if (!timer) timer = setInterval(tick, TICK_MS);
  }

  return {
    jobs: [],
    start: ({ fileName, files, totalMb }) => {
      const now = Date.now();
      const job: DownloadJob = {
        id: `dl-${Date.now()}-${seq++}`,
        fileName,
        files,
        totalMb,
        status: "queued",
        prepared: 0,
        progress: 0,
        speedMbps: 0,
        queuedAt: now,
        stageStartedAt: now,
        updatedAt: now,
        expiresAt: null,
      };
      set((s) => ({ jobs: [...s.jobs, job] }));
      ensureTicking();
    },
    download: (id) => {
      const now = Date.now();
      set((s) => ({
        jobs: s.jobs.map((j) =>
          j.id === id && j.status === "ready"
            ? { ...j, status: "downloading", progress: 0, speedMbps: 0, stageStartedAt: now, updatedAt: now }
            : j
        ),
      }));
      ensureTicking();
    },
    cancel: (id) =>
      set((s) => ({ jobs: s.jobs.map((j) => (j.id === id && isActive(j) ? { ...j, status: "cancelled" } : j)) })),
    clearDone: () => set((s) => ({ jobs: s.jobs.filter((j) => j.status !== "done" && j.status !== "cancelled") })),
  };
});
