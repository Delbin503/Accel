import * as React from "react";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { ItemButton } from "@accel/ui/components/ui/item";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Crop, Download, Maximize2, Minimize2, Pencil, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Slider } from "@accel/ui/components/ui/slider";
import { Switch } from "@accel/ui/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { SectionCard } from "@accel/ui/components/shared/SectionCard";
import { IconButton, PlaybackSettingsMenu } from "@accel/ui/components/shared/PlaybackControls";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { cn } from "@accel/ui/lib/utils";
import { ALL_RECORDINGS, cameraDayFiles, type DayRecording } from "@/mocks/dayRecordings";
import { useNvrDefaultsStore } from "@/stores/useNvrDefaultsStore";
import { cameraFrame } from "@/mocks/cameraFrames";
import { RecordingPlaybackBar } from "@/pages/recordings/RecordingPlaybackBar";
import { useRecordingPlayback } from "@/pages/recordings/recordingPlayback";
import { CropOverlay } from "./CropOverlay";
import { ExportEnhancedModal, type ExportableRecording } from "./ExportEnhancedModal";
import { TypeChip } from "./TypeChip";
import { useDownloadsStore } from "@/stores/useDownloadsStore";
import {
  ASPECTS,
  START_RECT,
  describeRect,
  rectForAspect,
  type AspectId,
  type CropRect,
  type SavedCrop,
} from "./cropRect";

/* ── Enhancement state ───────────────────────────────────────────────────── */

interface Enhancement {
  brightness: number; // %
  contrast: number;   // %
  sharpness: number;  // 0–100, drives the convolve kernel below
}

const NEUTRAL: Enhancement = {
  brightness: 100,
  contrast: 100,
  sharpness: 0,
};

/** What one video file has been given. Every video keeps its own. */
interface RecordingSettings {
  enh: Enhancement;
  /** The saved crop switched on for it, if any. */
  cropId: string | null;
}

const UNTOUCHED: RecordingSettings = { enh: NEUTRAL, cropId: null };

/** The crop box while it is being drawn. `editingId` is the saved crop being changed, if any. */
interface CropDraft {
  rect: CropRect;
  aspect: AspectId;
  editingId: string | null;
}

/* ── Adjustment slider ──────────────────────────────────────────────────────────────── */

function AdjustmentSlider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  neutral,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix: string;
  neutral: number;
  onChange: (v: number) => void;
}) {
  const changed = value !== neutral;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          <span className={cn("font-mono text-xs", changed ? "text-foreground" : "text-muted-foreground")}>
            {value}
            {suffix}
          </span>
          {changed && (
            <Button variant="link"
              type="button"
              onClick={() => onChange(neutral)}
              title={`Reset ${label}`}
              aria-label={`Reset ${label}`}
              className="h-auto border-0 p-0 text-3xs font-normal text-muted-foreground underline hover:text-foreground"
            >
              reset
            </Button>
          )}
        </div>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([n]) => onChange(n)}
        aria-label={label}
        className="w-full"
      />
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */

/** The clip's still — the camera's frame, or a stand-in gradient with enough
    structure for the filters to show when the camera has none. */
function ClipFrame({ src, filter }: { src: string | undefined; filter: string }) {
  if (src) {
    // Scaled past the edges to crop the burned-in camera banner, as Live Monitoring does.
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ filter }}>
        <img src={src} alt="" className="size-full scale-[1.18] object-cover" />
      </div>
    );
  }
  return (
    <div className="absolute inset-0 bg-camera-feed" style={{ filter }}>
      <div className="absolute left-[12%] top-[22%] size-24 rounded-full bg-media-foreground/15 blur-xl" />
      <div className="absolute right-[18%] bottom-[18%] h-28 w-40 rounded-lg bg-media-foreground/10" />
      <div className="absolute inset-x-0 top-1/2 h-px bg-media-foreground/15" />
    </div>
  );
}

/** The kept part of the frame, scaled to fit the viewer with black bars
    where its shape differs from the frame's. */
function CroppedFrame({ src, filter, rect }: { src: string | undefined; filter: string; rect: CropRect }) {
  // Pixel aspect of the box against the 16:9 viewer decides which side fills.
  const s = Math.min(1 / rect.w, 1 / rect.h);
  const w = rect.w * s;
  const h = rect.h * s;
  return (
    <div
      className="absolute overflow-hidden"
      style={{ left: `${((1 - w) / 2) * 100}%`, top: `${((1 - h) / 2) * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
    >
      <div
        className="absolute"
        style={{
          width: `${100 / rect.w}%`,
          height: `${100 / rect.h}%`,
          left: `${(-rect.x / rect.w) * 100}%`,
          top: `${(-rect.y / rect.h) * 100}%`,
        }}
      >
        <ClipFrame src={src} filter={filter} />
      </div>
    </div>
  );
}

/** The timeline under the frame. Keyed by video, so each one starts at its beginning. */
function VideoPlayerBar({ video, isFullscreen, onToggleFullscreen }: {
  video: DayRecording;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const { currentSec, setCurrentSec, isPlaying, setIsPlaying, pb, setPb } = useRecordingPlayback(video.durationMinutes * 60);
  return (
    <RecordingPlaybackBar
      recording={video}
      currentSec={currentSec}
      onSeek={setCurrentSec}
      isPlaying={isPlaying}
      onTogglePlay={() => setIsPlaying((v) => !v)}
      pb={pb}
      onPbChange={(next) => setPb((c) => ({ ...c, ...next }))}
      className="mt-3"
      actions={
        <>
          {/* The settings menu opens in a layer outside the fullscreen element, so it waits until fullscreen ends. */}
          {!isFullscreen && <PlaybackSettingsMenu pb={pb} onChange={(next) => setPb((c) => ({ ...c, ...next }))} />}
          <IconButton label={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={onToggleFullscreen}>
            {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </IconButton>
        </>
      }
    />
  );
}

export function VideoEnhancement() {
  /* Opened from Recordings → Enhance, the page starts on that recording; the
     dropdown switches to any other. From the drawer it also carries the videos
     that were ticked there. */
  const sent = useLocation().state as { recordingId?: string; fileIds?: string[] } | null;
  const [recordingId, setRecordingId] = React.useState(
    () => ALL_RECORDINGS.find((r) => r.id === sent?.recordingId)?.id ?? ALL_RECORDINGS[0].id,
  );
  const [sentVideos, setSentVideos] = React.useState<{ recordingId: string; ids: string[] } | null>(() =>
    sent?.recordingId && sent.fileIds?.length ? { recordingId: sent.recordingId, ids: sent.fileIds } : null,
  );
  const recording = ALL_RECORDINGS.find((r) => r.id === recordingId) ?? ALL_RECORDINGS[0];
  /* The camera-day's video files, any of which can be the one on screen: an
     operation recording carries its standby and motion clips, and long
     recordings come as several files when NVR Defaults sets a max. length per
     video — the same list the Recordings drawer shows. */
  const maxVideoMinutes = useNvrDefaultsStore((s) => s.maxVideoMinutes);
  const files = React.useMemo(() => cameraDayFiles(recording, maxVideoMinutes), [recording, maxVideoMinutes]);
  // The videos ticked in the drawer, until Show all brings back the rest.
  const sentIds = sentVideos?.recordingId === recordingId ? sentVideos.ids : null;
  const listed = sentIds ? files.filter((f) => sentIds.includes(f.id)) : files;
  const [fileId, setFileId] = React.useState(() => sent?.fileIds?.[0] ?? recordingId);
  // A split recording has no file under its own id; it opens on its first part.
  const file = files.find((f) => f.id === fileId) ?? listed[0] ?? files[0];
  const frame = cameraFrame(recording.cameraId);
  /* Every video keeps its own enhancements, so switching away and back loses
     nothing, and Export can send several at once. */
  const [settings, setSettings] = React.useState<Record<string, RecordingSettings>>({});
  const { enh, cropId: activeCropId } = settings[file.id] ?? UNTOUCHED;
  const fileIndex = React.useMemo(
    () => new Map(ALL_RECORDINGS.flatMap((r) => cameraDayFiles(r, maxVideoMinutes)).map((f) => [f.id, f] as const)),
    [maxVideoMinutes],
  );

  function update(fn: (cur: RecordingSettings) => RecordingSettings) {
    setSettings((all) => ({ ...all, [file.id]: fn(all[file.id] ?? UNTOUCHED) }));
  }
  const setActiveCropId = (cropId: string | null) => update((cur) => ({ ...cur, cropId }));

  /* Crops are drawn on the video and saved; a saved crop does nothing until
     it is switched on, and only one can be on at a time. Saved crops are
     shared by every recording, so the same framing can be reused. */
  const [savedCrops, setSavedCrops] = React.useState<SavedCrop[]>([]);
  const [draft, setDraft] = React.useState<CropDraft | null>(null);
  const activeCrop = savedCrops.find((c) => c.id === activeCropId) ?? null;
  const [exportOpen, setExportOpen] = React.useState(false);

  /* Fullscreen takes the video and its player bar; Escape or the button leaves it. */
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  React.useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement !== null && document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    stageRef.current?.requestFullscreen().catch(() => toast.error("Fullscreen isn't available in this browser."));
  }
  const startDownload = useDownloadsStore((s) => s.start);

  /** A recording's enhancements in words, e.g. ["Brightness 120%", "Crop 1 · 60% × 50%"]. */
  function summarize({ enh: e, cropId }: RecordingSettings): string[] {
    const crop = savedCrops.find((c) => c.id === cropId);
    return [
      e.brightness !== NEUTRAL.brightness && `Brightness ${e.brightness}%`,
      e.contrast !== NEUTRAL.contrast && `Contrast ${e.contrast}%`,
      e.sharpness !== NEUTRAL.sharpness && `Sharpness ${e.sharpness}`,
      crop && `${crop.name} · ${describeRect(crop.rect)}`,
    ].filter((a): a is string => Boolean(a));
  }

  /** Every video with enhancements, across all recordings, the one on screen first. */
  const exportable: ExportableRecording[] = Object.entries(settings)
    .flatMap(([id, videoSettings]) => {
      const video = fileIndex.get(id);
      const applied = summarize(videoSettings);
      return video && applied.length > 0 ? [{ rec: video, files: [video], applied }] : [];
    })
    .sort((a, b) => Number(b.rec.id === file.id) - Number(a.rec.id === file.id));
  const enhancedIds = new Set(exportable.map((i) => i.rec.id));

  // Moving between videos keeps what each one was given.
  function pickFile(id: string) {
    setFileId(id);
    setDraft(null);
  }

  function pickRecording(id: string) {
    setRecordingId(id);
    setFileId(id);
    setDraft(null);
  }

  const dirty = JSON.stringify(enh) !== JSON.stringify(NEUTRAL) || activeCropId !== null;

  function patch(next: Partial<Enhancement>) {
    update((cur) => ({ ...cur, enh: { ...cur.enh, ...next } }));
  }

  function startCrop(edit?: SavedCrop) {
    setDraft({ rect: edit?.rect ?? activeCrop?.rect ?? START_RECT, aspect: "free", editingId: edit?.id ?? null });
  }

  function pickAspect(id: AspectId) {
    if (!draft) return;
    const ratio = ASPECTS.find((a) => a.id === id)?.ratio ?? null;
    setDraft({ ...draft, aspect: id, rect: ratio ? rectForAspect(ratio, draft.rect) : draft.rect });
  }

  function saveCrop() {
    if (!draft) return;
    if (draft.editingId) {
      setSavedCrops((list) => list.map((c) => (c.id === draft.editingId ? { ...c, rect: draft.rect } : c)));
      toast.success("Crop updated");
    } else {
      const n = savedCrops.length + 1;
      const crop: SavedCrop = { id: `crop-${Date.now()}`, name: `Crop ${n}`, rect: draft.rect };
      setSavedCrops((list) => [...list, crop]);
      toast.success(`Saved as ${crop.name}`, { description: "Switch it on under Crop to apply it to the video." });
    }
    setDraft(null);
  }

  function deleteCrop(id: string) {
    setSavedCrops((list) => list.filter((c) => c.id !== id));
    // Switch it off wherever it was on.
    setSettings((all) =>
      Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.cropId === id ? { ...v, cropId: null } : v])),
    );
  }

  /* Brightness and contrast are native CSS filters. Sharpness has no CSS
     equivalent, so it runs through the SVG convolve kernel defined below —
     amount 0 leaves the frame untouched. */
  const cssFilter = [
        `brightness(${enh.brightness}%)`,
        `contrast(${enh.contrast}%)`,
        enh.sharpness > 0 ? "url(#accel-sharpen)" : "",
      ]
        .filter(Boolean)
        .join(" ");

  const k = enh.sharpness / 100; // 0 → identity, 1 → full sharpen
  const kernel = [
    0, -k, 0,
    -k, 1 + 4 * k, -k,
    0, -k, 0,
  ].map((n) => Number(n.toFixed(3))).join(" ");

  const draftRatio = draft ? ASPECTS.find((a) => a.id === draft.aspect)?.ratio ?? null : null;

  return (
    <div data-slot="video-enhancement-page" className="flex flex-col gap-section">
      {/* The sharpen kernel lives once, off-screen, and is referenced by filter url(). */}
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <filter id="accel-sharpen">
            <feConvolveMatrix order="3" preserveAlpha="true" kernelMatrix={kernel} />
          </filter>
        </defs>
      </svg>

      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>Video Enhancement</PageHeader.Title>
          <PageHeader.Description>{file.id} · {recording.cameraName}</PageHeader.Description>
        </PageHeader.Content>
        <PageHeader.Actions>
          <Button
            variant="outline"
            size="sm"
            disabled={!dirty}
            onClick={() => update(() => UNTOUCHED)}
            className="gap-1.5"
          >
            <RotateCcw className="size-3.5" />
            Reset
          </Button>
          {/* Counts every enhanced video, not only the one on screen. */}
          <Button
            size="sm"
            disabled={exportable.length === 0}
            className="gap-1.5"
            aria-label={`Export ${exportable.length} enhanced video${exportable.length === 1 ? "" : "s"}`}
            onClick={() => setExportOpen(true)}
          >
            <Download className="size-3.5" />
            Export ({exportable.length})
          </Button>
        </PageHeader.Actions>
      </PageHeader>

      <div data-slot="video-enhancement-page-workspace" className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
        {/* ── Viewer ── */}
        <div data-slot="video-enhancement-page-viewer" className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          <div data-slot="video-enhancement-page-viewer-header" className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <p className="text-base font-semibold text-foreground">{recording.cameraName}</p>

            <Select value={recordingId} onValueChange={pickRecording}>
              <SelectTrigger size="sm" className="w-96 max-w-full" aria-label="Recording to enhance">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end" className="max-h-80">
                {ALL_RECORDINGS.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{r.id} · {r.cameraName} · {r.dateLabel}</span>
                      <TypeChip rec={r} />
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Crop mode toolbar — shape, then cancel or save */}
          {draft && (
            <div data-slot="video-enhancement-page-crop-toolbar" className="flex flex-wrap items-center gap-2 border-b border-border bg-primary/5 px-4 py-2">
              <Crop className="size-4 text-primary-ink" />
              <span className="text-sm font-semibold text-foreground">
                {draft.editingId ? `Editing ${savedCrops.find((c) => c.id === draft.editingId)?.name}` : "Crop mode"}
              </span>
              <span className="text-xs text-muted-foreground">Drag the box to move it, its handles to resize.</span>
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                <SegmentedControl
                  type="single"
                  variant="outline"
                  size="sm"
                  value={draft.aspect}
                  onValueChange={(next) => next && pickAspect(next as AspectId)}
                >
                {ASPECTS.map((a) => (
                  <SegmentedControlItem value={a.id}
                    key={a.id}
                    className={cn(
                      "h-auto rounded-md border px-2 py-0.5 text-xs font-medium transition-colors duration-[var(--duration-fast)] ease-standard",
                      draft.aspect === a.id
                        ? "data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary-ink"
                        : "border-border bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground"
                    )}
                  >
                    {a.label}
                  </SegmentedControlItem>
                ))}
                </SegmentedControl>
                <div className="mx-1 h-4 w-px bg-border" />
                <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>Cancel</Button>
                <Button size="sm" onClick={saveCrop}>{draft.editingId ? "Save changes" : "Save crop"}</Button>
              </div>
            </div>
          )}

          <div
            ref={stageRef}
            data-slot="video-enhancement-page-stage"
            className={cn("bg-media p-4", isFullscreen && "flex flex-col items-center justify-center p-6")}
          >
            {/* In fullscreen the frame and its bar take the widest 16:9 that still leaves room for the bar. */}
            <div data-slot="video-enhancement-page-stage-inner" className={cn("w-full", isFullscreen && "w-[min(100%,calc((100vh-8rem)*16/9))]")}>
            <div className="relative mx-auto aspect-video w-full overflow-hidden rounded-lg">
              {/* Drawing shows the whole frame; otherwise a crop that is on shows only what it keeps. */}
              {activeCrop && !draft ? (
                <CroppedFrame src={frame} filter={cssFilter} rect={activeCrop.rect} />
              ) : (
                <ClipFrame src={frame} filter={cssFilter} />
              )}

              {draft && <CropOverlay rect={draft.rect} ratio={draftRatio} onChange={(rect) => setDraft({ ...draft, rect })} />}

              {/* Hidden while drawing so it never sits under the box's size label. */}
              {!draft && (
                <span className="pointer-events-none absolute left-2 top-2 rounded bg-scrim/70 px-1.5 py-px text-2xs text-media-foreground">
                  {file.id} · {recording.cameraName}
                </span>
              )}
              {activeCrop && !draft && (
                <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-primary-fill px-1.5 py-px text-2xs font-bold text-primary-foreground">
                  <Crop className="size-3" />
                  {activeCrop.name}
                </span>
              )}
            </div>

            <div data-slot="video-enhancement-page-player">
              <VideoPlayerBar key={file.id} video={file} isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen} />
            </div>
            </div>
          </div>

          {/* Resolved settings — legible in review without opening devtools */}
          <div data-slot="video-enhancement-page-settings-readout" className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border px-4 py-2.5 font-mono text-2xs text-muted-foreground">
            <span>brightness: <span className="text-foreground">{enh.brightness}%</span></span>
            <span>contrast: <span className="text-foreground">{enh.contrast}%</span></span>
            <span>sharpness: <span className="text-foreground">{enh.sharpness}</span></span>
            <span>
              crop: <span className="text-foreground">{activeCrop ? `${activeCrop.name} (${describeRect(activeCrop.rect)})` : "off"}</span>
            </span>
          </div>
        </div>


        {/* ── Controls ── */}
        <div data-slot="video-enhancement-page-controls" className="flex flex-col gap-4">
          {/* ── Pick the video first; the settings below belong to it ── */}
          {files.length > 1 && (
            <SectionCard
              collapsible
              size="sm"
              title={`Recordings in ${recording.id}`}
              description={`${listed.length === files.length ? files.length : `${listed.length} of ${files.length}`} videos · set per video`}
              action={
                listed.length < files.length ? (
                  <Button
                    variant="link"
                    className="h-auto border-0 p-0 text-xs font-normal text-primary-ink"
                    onClick={() => setSentVideos(null)}
                  >
                    Show all
                  </Button>
                ) : undefined
              }
              flushBody
            >
              <ul data-slot="video-enhancement-page-files-list" className="max-h-60 divide-y divide-border/60 overflow-y-auto">
                {listed.map((f) => {
                  const active = f.id === file.id;
                  return (
                    <li key={f.id}>
                      <ItemButton variant="plain"
                        type="button"
                        onClick={() => pickFile(f.id)}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "gap-3 py-2 pr-4 transition-colors duration-[var(--duration-fast)] ease-standard",
                          active ? "bg-primary/10" : "hover:bg-muted/50",
                          // Motion clips sit under their standby.
                          f.type === "motion" ? "pl-8" : "pl-4"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className={cn("truncate font-mono text-sm", active ? "font-semibold text-primary-ink" : "text-foreground")}>
                            {f.id}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-2xs text-muted-foreground">
                            <span className="whitespace-nowrap">{f.startsAt} – {f.endsAt} · {f.fileSizeDisplay}</span>
                            {enhancedIds.has(f.id) && (
                              <span className="inline-flex items-center gap-0.5 font-sans font-semibold text-primary-ink">
                                <Sparkles className="size-3" />
                                Enhanced
                              </span>
                            )}
                          </p>
                        </div>
                        <TypeChip rec={f} />
                      </ItemButton>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          )}

          <SectionCard collapsible size="sm" title="Image" description="Applied on playback and on export.">
            <div data-slot="video-enhancement-page-image-controls" className="space-y-4">
              <AdjustmentSlider
                label="Brightness"
                value={enh.brightness}
                min={50}
                max={180}
                suffix="%"
                neutral={100}
                onChange={(v) => patch({ brightness: v })}
              />
              <AdjustmentSlider
                label="Contrast"
                value={enh.contrast}
                min={50}
                max={200}
                suffix="%"
                neutral={100}
                onChange={(v) => patch({ contrast: v })}
              />
              <AdjustmentSlider
                label="Sharpness"
                value={enh.sharpness}
                min={0}
                max={100}
                suffix=""
                neutral={0}
                onChange={(v) => patch({ sharpness: v })}
              />
            </div>
          </SectionCard>

          <SectionCard collapsible size="sm" title="Crop" description="Draw it on the video, save, switch on.">
            <div data-slot="video-enhancement-page-crop-controls" className="space-y-3">
              <Button
                variant={draft && !draft.editingId ? "default" : "outline"}
                size="sm"
                className="w-full gap-1.5"
                onClick={() => (draft ? setDraft(null) : startCrop())}
              >
                <Crop className="size-3.5" />
                {draft ? "Cancel cropping" : "Draw crop area"}
              </Button>

              {savedCrops.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                  No saved crops yet. Draw one on the video and save it.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {savedCrops.map((c) => {
                    const on = c.id === activeCropId;
                    return (
                      <li key={c.id} className={cn("flex items-center gap-2 px-3 py-2", on && "bg-primary/5")}>
                        <div className="min-w-0 flex-1">
                          <p className={cn("truncate text-sm font-semibold", on ? "text-primary-ink" : "text-foreground")}>{c.name}</p>
                          <p className="font-mono text-2xs text-muted-foreground">{describeRect(c.rect)}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground"
                          aria-label={`Edit ${c.name}`}
                          onClick={() => startCrop(c)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${c.name}`}
                          onClick={() => deleteCrop(c.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                        <Switch
                          checked={on}
                          onCheckedChange={(v) => setActiveCropId(v ? c.id : null)}
                          aria-label={`Apply ${c.name} to the video`}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </SectionCard>

          <div data-slot="video-enhancement-page-hint" className="rounded-xl border border-border bg-card p-3">
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Sparkles className="mt-0.5 size-3 flex-shrink-0 text-primary-ink" />
              Enhancements are non-destructive — they are stored alongside the clip and applied
              on playback or when exporting. The original recording is untouched.
            </p>
          </div>
        </div>
      </div>

      <ExportEnhancedModal
        open={exportOpen}
        onOpenChange={setExportOpen}
        items={exportable}
        currentId={file.id}
        onExport={(chosen) => {
          setExportOpen(false);
          const all = chosen.flatMap((c) => c.files);
          const totalMb = all.reduce((t, f) => t + f.fileSizeMb, 0);
          const fileName = chosen.length === 1 ? `${chosen[0].rec.id}-enhanced.zip` : `Accel-enhanced-${chosen.length}-videos.zip`;
          // Progress shows in the top bar's download indicator, as Recordings → Export does.
          startDownload({
            fileName,
            files: all.map((f) => ({ name: `${f.id}-enhanced.mp4`, size: f.fileSizeDisplay })),
            totalMb,
          });
          toast.success(`Preparing ${fileName}`, {
            description: "Download it from the download icon at the top once it is ready.",
            duration: 3000,
          });
        }}
      />
    </div>
  );
}

export default VideoEnhancement;
