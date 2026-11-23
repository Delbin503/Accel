import * as React from "react";
import { ItemButton } from "@accel/ui/components/ui/item";
import {
  Maximize2,
  Pause,
  Play,
  Video,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Modal, ModalContent } from "@accel/ui/components/shared/Modal";
import { DialogTitle } from "@accel/ui/components/ui/dialog";
import { cn } from "@accel/ui/lib/utils";
import { RECORDING_TYPES, TONE_CLASSES } from "@/lib/recordingTypes";
import { IconButton, PlaybackSettingsMenu, ZoomSurface } from "@accel/ui/components/shared/PlaybackControls";
import { NO_ZOOM, isZoomed, zoomPercent, zoomTransform } from "@accel/ui/lib/playback";
import { periodsFor, type DayRecording } from "@/mocks/dayRecordings";
import { RecordingPlaybackBar } from "./RecordingPlaybackBar";
import { fmtClock, useRecordingPlayback } from "./recordingPlayback";

/* The player is a pop-up now, not the first thing in the drawer — a camera-day
   holds several recordings, so there is no single video to lead with. The
   drawer lists the day's recordings and this opens the one you pick. */

/* Mounted under a key of the recording id, so picking a different recording
   starts a fresh player instead of resetting one through an effect. */
function PlayerBody({ recording, zoomArmed, setZoomArmed }: {
  recording: DayRecording;
  /* Owned by the modal: Radix reads Escape in the capture phase, so the pop-up
     itself has to know it is in zoom mode to swallow that first press. */
  zoomArmed: boolean;
  setZoomArmed: (v: boolean) => void;
}) {
  const totalSec = recording.durationMinutes * 60;
  const { currentSec, setCurrentSec, isPlaying, setIsPlaying, pb, setPb } = useRecordingPlayback(totalSec);

  const def = RECORDING_TYPES.find((t) => t.id === recording.type) ?? RECORDING_TYPES[0];
  const tone = TONE_CLASSES[def.tone];
  const periods = periodsFor(recording);

  function seekTo(fraction: number) {
    setCurrentSec(Math.round(Math.min(1, Math.max(0, fraction)) * totalSec));
  }

  return (
    <>
      {/* Header */}
      <div data-slot="recording-player-header" className="flex items-start justify-between gap-3 border-b border-border bg-card px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wider", tone.chip)}>
              {def.label}
            </span>
            <span className="rounded border border-border bg-muted px-1.5 py-px font-mono text-2xs text-muted-foreground">
              {recording.id}
            </span>
          </div>
          <DialogTitle className="text-lg font-bold text-foreground">
            {recording.cameraName} · {recording.dateLabel}
          </DialogTitle>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Video className="size-3" />
            {recording.cameraId}
            <span className="text-muted-foreground">·</span>
            {recording.startsAtDisplay} – {recording.endsAtDisplay}
            <span className="text-muted-foreground">·</span>
            <span className="font-mono">{recording.durationDisplay}</span>
            <span className="text-muted-foreground">·</span>
            <span className="font-mono">{recording.resolution}</span>
          </p>
        </div>
      </div>

      {/* Player */}
      <div data-slot="recording-player-body" className="overflow-y-auto p-5">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div data-slot="recording-player-stage" className="relative aspect-video w-full overflow-hidden bg-media">
            <div
              className="absolute inset-0 origin-top-left transition-transform duration-[var(--duration-normal)] ease-standard"
              style={{
                background: "radial-gradient(120% 80% at 50% 60%, rgba(180,140,80,0.18) 0%, rgba(60,40,20,0.1) 40%, rgba(0,0,0,0.95) 100%)",
                transform: zoomTransform(pb.zoom),
              }}
            />
            <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-md bg-scrim/70 px-2 py-0.5 text-2xs font-bold uppercase tracking-widest text-media-foreground/90 backdrop-blur-sm">
              <span className={cn("size-1.5 rounded-full", isPlaying ? "animate-pulse bg-severity-critical" : "bg-media-foreground/60")} />
              {isPlaying ? "Playing" : "Paused"}
            </span>
            <ItemButton variant="plain"
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="absolute inset-0 justify-center gap-0"
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-scrim/45 backdrop-blur-sm transition-transform hover:scale-105">
                {isPlaying ? <Pause className="size-6 text-media-foreground" /> : <Play className="size-6 text-media-foreground" />}
              </span>
            </ItemButton>

            {zoomArmed && (
              <ZoomSurface
                zoom={pb.zoom}
                onChange={(z) => setPb((c) => ({ ...c, zoom: z }))}
                onExit={() => setZoomArmed(false)}
              />
            )}

            {/* Overlay controls — the same bar the live tiles carry. */}
            <RecordingPlaybackBar
              recording={recording}
              currentSec={currentSec}
              onSeek={setCurrentSec}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((v) => !v)}
              pb={pb}
              onPbChange={(next) => setPb((c) => ({ ...c, ...next }))}
              className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-scrim/90 via-scrim/70 to-transparent px-3 pb-2 pt-8"
              actions={
                <>
                  {isZoomed(pb.zoom) && (
                    <span className="rounded bg-media-foreground/15 px-1 font-mono text-3xs font-semibold text-media-foreground">
                      {zoomPercent(pb.zoom)}
                    </span>
                  )}
                  {/* Arm zoom, leave zoom mode, reset the frame — in that order. */}
                  <IconButton
                    label={zoomArmed ? "Exit zoom mode" : isZoomed(pb.zoom) ? "Reset zoom" : "Zoom — scroll or + / −"}
                    active={zoomArmed || isZoomed(pb.zoom)}
                    onClick={() => {
                      if (zoomArmed) setZoomArmed(false);
                      else if (isZoomed(pb.zoom)) setPb((c) => ({ ...c, zoom: NO_ZOOM }));
                      else setZoomArmed(true);
                    }}
                  >
                    {!zoomArmed && isZoomed(pb.zoom) ? <ZoomOut className="size-4" /> : <ZoomIn className="size-4" />}
                  </IconButton>
                  <PlaybackSettingsMenu pb={pb} onChange={(next) => setPb((c) => ({ ...c, ...next }))} />
                  <IconButton label="Fullscreen">
                    <Maximize2 className="size-4" />
                  </IconButton>
                </>
              }
            />
          </div>
        </div>

        {/* Detected periods, so the pop-up carries the triage context too */}
        <div data-slot="recording-player-periods" className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Detected Periods</p>
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {periods.map((p) => (
              <ItemButton variant="plain" key={p.label + p.at} onClick={() => seekTo(p.at)}
                className="gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/40">
                <span className={cn("size-2 shrink-0 rounded-full",
                  p.tone === "info" && "bg-info",
                  p.tone === "warning" && "bg-warning",
                  p.tone === "critical" && "bg-severity-critical")} />
                <span className="min-w-0 flex-1 truncate text-base text-foreground">{p.label}</span>
                <span className="shrink-0 font-mono text-2xs text-muted-foreground">
                  {fmtClock(Math.round(p.at * totalSec))}
                </span>
              </ItemButton>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function RecordingPlayerModal({ recording, open, onClose }: {
  recording: DayRecording | null;
  open: boolean;
  onClose: () => void;
}) {
  const [zoomArmed, setZoomArmed] = React.useState(false);

  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setZoomArmed(false);
          onClose();
        }
      }}
    >
      <ModalContent
        size="lg"
        className="gap-0"
        aria-describedby={undefined}
        // First Escape leaves zoom mode, the next one closes the pop-up.
        onEscapeKeyDown={(e) => {
          if (zoomArmed) {
            e.preventDefault();
            setZoomArmed(false);
          }
        }}
      >
        {recording && (
          <PlayerBody
            key={recording.id}
            recording={recording}
            zoomArmed={zoomArmed}
            setZoomArmed={setZoomArmed}
          />
        )}
      </ModalContent>
    </Modal>
  );
}
