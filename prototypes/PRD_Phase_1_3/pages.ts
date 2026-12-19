import { Crosshair, Film, FlagTriangleRight, LayoutDashboard, PlayCircle, Settings, Sparkles } from "lucide-react";
import { SystemConfigRecording } from "./SystemConfigRecording";
import { LiveMonitoringProposal } from "./LiveMonitoringProposal";
import { RecordingsByDay } from "@/pages/recordings";
import { VideoEnhancement } from "@/pages/video-enhancement";
import { CustomDashboard } from "./CustomDashboard";
import { AarDashboard } from "./aar/AarDashboard";
import { GolfDashboard } from "./golf/GolfDashboard";

/* Phase 1.3 proposals.

   Each proposal is a full PRD page of its own, linked from the phase index,
   rather than a tab inside one page — so each is reviewed at the size it
   would actually ship at.

   Paths mirror the real app's routes, so the sidebar's own links land on the
   matching proposal instead of bouncing back to the index. */

/** Proposals merged into Phase 1. Their routes stay (the sidebar still links
 *  to them) but the phase index no longer lists them. Recordings is listed
 *  again: Phase 1.3 reviews it as a module of its own. */
export const MERGED_INTO_PHASE_ONE: readonly string[] = ["/dashboard", "/config", "/live", "/enhancement"];

export const PAGES = [
  {
    /* "/" is the phase index here, so the dashboard proposal takes /dashboard. */
    path: "/dashboard",
    title: "Customizable Dashboard",
    subtitle: "Dashboard, rebuilt",
    icon: LayoutDashboard,
    refs: "No ref yet",
    summary:
      "The current dashboard, now arranged by each user. Customize enters edit mode: drag panels to reorder, click one to move or remove it, and drag hidden panels back in from the drawer.",
    points: [
      "Visitor counts join as a panel of their own",
      "Removed panels park in a drawer, never lost",
      "Cancel reverts, Reset restores the default",
    ],
    Component: CustomDashboard,
  },
  {
    path: "/config",
    title: "System Configuration",
    subtitle: "Camera Defaults › Recording Schedule",
    icon: Settings,
    refs: "VMS-VR-001 … 004",
    summary:
      "Recording configured where it would really live — inside Camera Defaults, as a list of sites. A weekly schedule sits above every mode: pick a day, pick what it records in.",
    points: ["A day runs continuous, operation, or closed", "Spec minimums warn rather than block", "Weekly coverage strip, overnight windows included"],
    Component: SystemConfigRecording,
  },
  {
    path: "/live",
    title: "Synchronised Playback",
    subtitle: "Live Monitoring, rebuilt",
    icon: PlayCircle,
    refs: "VMS-VPB-001, VMS-VPB-002",
    summary:
      "A camera wall with a checkbox on every tile, narrowed by site and area. Pick several cameras, open Playback settings, and the view narrows to just those channels with one set of controls driving all of them.",
    points: ["Site and area filters narrow the wall · click any tile to expand it", "Selection bar → Clear selection · Playback settings", "Shared speed, zoom and transport across the selection"],
    Component: LiveMonitoringProposal,
  },
  {
    path: "/recordings",
    title: "Recordings",
    subtitle: "Recordings, rebuilt",
    icon: Film,
    refs: "VMS-VR-001 … 004",
    summary:
      "The Recordings page where a card is a camera's whole day, not one file. The chip counts the recordings inside it, and opening it leads with the recording info rather than a video.",
    points: [
      "Card chip reads \"3 Recordings\", not a single mode",
      "Drawer opens on Recording Info, then lists the day's recordings",
      "Picking one opens the player in a pop-up",
    ],
    Component: RecordingsByDay,
  },
  {
    path: "/enhancement",
    title: "Video Enhancement",
    subtitle: "Recordings › playback",
    icon: Sparkles,
    refs: "VMS-VPB-004",
    summary:
      "Non-destructive crop, brightness, sharpness and contrast on a recorded clip. Opens on the recording chosen in Recordings; a dropdown switches to any other.",
    points: ["Crop presets plus per-side insets", "Discarded region dims instead of disappearing", "Sharpness runs through an SVG convolve kernel"],
    Component: VideoEnhancement,
  },
  {
    path: "/aar",
    title: "AAR",
    subtitle: "After Action Review · indoor range",
    icon: Crosshair,
    refs: "No ref yet",
    summary:
      "The Firer AAR results for one finished session: points and misses on the target board, the session's key recommendations, and every analyser panel — video, cues, recoil, breathing, stability, flinch and wobble bubble — for any shot.",
    points: [
      "Points, misses, mean radius, CEP and group size up top",
      "Key recommendations link to the shots and panel behind them",
      "Pick a shot once — every panel below follows it",
    ],
    Component: AarDashboard,
  },
  {
    path: "/golf",
    title: "Swing Assessment",
    subtitle: "Training Assessment · golf",
    icon: FlagTriangleRight,
    refs: "No ref yet",
    summary:
      "The AAR layout for one golfer's lesson at an indoor bay: the swing read off face-on and down-the-line cameras at five key moments, launch-monitor data, the fundamentals graded against last lesson, and the faults to fix with a drill each.",
    points: [
      "Pick a swing once — video, review, ball data and signals follow it",
      "Coach confirms or dismisses each AI finding",
      "Compare two swings side by side or overlaid, synced at a moment",
    ],
    Component: GolfDashboard,
  },
] as const;
