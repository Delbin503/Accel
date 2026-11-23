import * as React from "react";
import { CircleDot, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { IconButton } from "@accel/ui/components/shared/PlaybackControls";
import type { PlaybackState } from "@accel/ui/lib/playback";
import { cn } from "@accel/ui/lib/utils";
import { periodsFor, type DayRecording } from "@/mocks/dayRecordings";
import { fmtClock } from "./recordingPlayback";

/* A recording's start and end, detected-period count, timeline and transport.
   The pop-up lays it over the video; Video Enhancement puts it under the frame. */

export function RecordingPlaybackBar({
  recording,
  currentSec,
  onSeek,
  isPlaying,
  onTogglePlay,
  pb,
  onPbChange,
  actions,
  className,
}: {
  recording: DayRecording;
  currentSec: number;
  onSeek: (sec: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  pb: PlaybackState;
  onPbChange: (next: Partial<PlaybackState>) => void;
  /** Right-hand controls, such as zoom and playback settings. */
  actions?: React.ReactNode;
  className?: string;
}) {
  const totalSec = recording.durationMinutes * 60;
  const periods = periodsFor(recording);
  const progress = totalSec > 0 ? (currentSec / totalSec) * 100 : 0;
  const seek = (sec: number) => onSeek(Math.min(totalSec, Math.max(0, Math.round(sec))));

  return (
    <div data-slot="recording-player-controls" className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center justify-between gap-2 text-3xs text-media-foreground/70">
        <span className="font-mono">{recording.startsAtDisplay}</span>
        <span className="inline-flex items-center gap-1">
          <CircleDot className="size-3 text-success" />
          <strong className="text-media-foreground">{periods.length}</strong> detected period{periods.length === 1 ? "" : "s"}
        </span>
        <span className="font-mono">{recording.endsAtDisplay}</span>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Playback position"
        aria-valuemin={0}
        aria-valuemax={totalSec}
        aria-valuenow={currentSec}
        aria-valuetext={fmtClock(currentSec)}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          seek(((e.clientX - r.left) / r.width) * totalSec);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") { e.preventDefault(); seek(currentSec - 30); }
          if (e.key === "ArrowRight") { e.preventDefault(); seek(currentSec + 30); }
        }}
        className="group/track relative flex h-4 w-full cursor-pointer items-center"
      >
        <div className="absolute inset-x-0 h-1 rounded-full bg-media-foreground/25" />
        <div className="absolute left-0 h-1 rounded-full bg-severity-critical" style={{ width: `${progress}%` }} />
        {periods.map((p) => (
          <span key={p.label + p.at} title={p.label}
            className={cn("absolute size-1.5 -translate-x-1/2 rounded-full",
              p.tone === "info" && "bg-info",
              p.tone === "warning" && "bg-warning",
              p.tone === "critical" && "bg-severity-critical")}
            style={{ left: `${p.at * 100}%` }} />
        ))}
        <span className="absolute size-3 -translate-x-1/2 scale-0 rounded-full bg-severity-critical transition-transform group-hover/track:scale-100"
          style={{ left: `${progress}%` }} />
      </div>

      <div className="flex items-center gap-1">
        <IconButton label="Back 30 seconds" onClick={() => seek(currentSec - 30)}>
          <RotateCcw className="size-4" />
        </IconButton>
        <IconButton label={isPlaying ? "Pause" : "Play"} onClick={onTogglePlay}>
          {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
        </IconButton>
        <IconButton label="Forward 30 seconds" onClick={() => seek(currentSec + 30)}>
          <RotateCw className="size-4" />
        </IconButton>
        <IconButton label={pb.muted ? "Unmute" : "Mute"} onClick={() => onPbChange({ muted: !pb.muted })}>
          {pb.muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </IconButton>
        <span className="ml-1 font-mono text-3xs text-media-foreground/85">
          {fmtClock(currentSec)} / {recording.durationDisplay}
        </span>

        <div className="ml-auto flex items-center gap-0.5">
          {pb.speed !== 1 && (
            <span className="rounded bg-media-foreground/15 px-1 font-mono text-3xs font-semibold text-media-foreground">{pb.speed}×</span>
          )}
          {actions}
        </div>
      </div>
    </div>
  );
}
