import * as React from "react";
import { LIVE_STATE, type PlaybackState } from "@accel/ui/lib/playback";

/* Playback state shared by the Recordings pop-up and Video Enhancement. */

export function fmtClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Mount it under a key of the video's id, so a different video starts fresh. */
export function useRecordingPlayback(totalSec: number) {
  const [currentSec, setCurrentSec] = React.useState(0);
  const [isPlaying, setIsPlaying] = React.useState(false);
  /* Same state shape the live tiles use, so the controls behave identically. */
  const [pb, setPb] = React.useState<PlaybackState>(LIVE_STATE);

  React.useEffect(() => {
    if (!isPlaying || totalSec === 0) return;
    const id = setInterval(() => {
      setCurrentSec((s) => {
        if (s >= totalSec) {
          setIsPlaying(false);
          return totalSec;
        }
        return Math.min(totalSec, s + 30);
      });
    }, 500 / pb.speed);
    return () => clearInterval(id);
  }, [isPlaying, totalSec, pb.speed]);

  return { currentSec, setCurrentSec, isPlaying, setIsPlaying, pb, setPb };
}
