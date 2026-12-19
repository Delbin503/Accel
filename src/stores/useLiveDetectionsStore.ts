import { create } from "zustand";
import { MOCK_EVENTS } from "@/mocks/detectionFeed";
import type { DetectionEvent } from "@/types/detection";

/* Live detections, raised app-wide by the top bar's alerts button.

   Kept in a store so every page shares one feed: the top bar shows the new
   ones with a count, and Live Monitoring's side panel lists them all.

   Each live detection points at a real Detection Feed event, so opening one
   lands on that event's own details drawer. */

export interface LiveDetection {
  /** Unique per raise — the same feed event can be raised again later. */
  id: string;
  event: DetectionEvent;
  /** When it was raised (ms). */
  at: number;
}

/** The side panel keeps the most recent ones; older rows live in the feed. */
const MAX_KEPT = 50;

/** What the page on screen does with the alerts (Live Monitoring has its own list). */
export interface LiveDetectionsPage {
  /** Where opening one goes. */
  href: (eventId: string) => string;
  /** The "show all" link: label and action. */
  showAllLabel: string;
  onShowAll: () => void;
}

interface LiveDetectionsState {
  detections: LiveDetection[];
  /** Ids still waiting in the top bar as new. */
  cardIds: string[];
  /** How many have been raised — walks the simulated feed forward. */
  raised: number;
  /** True while a page is already listing them (Live Monitoring's detections tab):
   *  new ones skip the top bar, and its button is off. */
  listOpen: boolean;
  /** Set by a page that has its own detections list; null elsewhere. */
  page: LiveDetectionsPage | null;
  /** `showCard` decides whether it also waits in the top bar — not when its severity doesn't pop up. */
  raise: (cameraIds: string[], showCard?: (event: DetectionEvent) => boolean) => void;
  dismissCard: (id: string) => void;
  clearCards: () => void;
  setListOpen: (open: boolean) => void;
  setPage: (page: LiveDetectionsPage | null) => void;
}

export const useLiveDetectionsStore = create<LiveDetectionsState>((set) => ({
  detections: [],
  cardIds: [],
  raised: 0,
  listOpen: false,
  page: null,
  /** Raises the next feed event that belongs to one of the given (online) cameras. */
  raise: (cameraIds, showCard = () => true) =>
    set((s) => {
      const pool = MOCK_EVENTS.filter((e) => e.status !== "dismissed" && cameraIds.includes(e.camera));
      if (pool.length === 0) return s;
      const event = pool[s.raised % pool.length];
      const detection: LiveDetection = { id: `live-${s.raised + 1}`, event, at: Date.now() };
      return {
        raised: s.raised + 1,
        detections: [detection, ...s.detections].slice(0, MAX_KEPT),
        cardIds: !s.listOpen && showCard(event) ? [detection.id, ...s.cardIds] : s.cardIds,
      };
    }),
  dismissCard: (id) => set((s) => ({ cardIds: s.cardIds.filter((x) => x !== id) })),
  clearCards: () => set({ cardIds: [] }),
  setListOpen: (listOpen) => set(listOpen ? { listOpen, cardIds: [] } : { listOpen }),
  setPage: (page) => set({ page }),
}));

/** Feed summaries carry inline markup ([[ref]], **bold**, !!anomaly!!) — alerts show plain text. */
export const plainSummary = (summary: string) => summary.replace(/\[\[|\]\]|\*\*|!!/g, "");

/** Seconds-resolution "ago" for a live list; the shared formatter stops at minutes. */
export function agoLabel(at: number, now: number) {
  const sec = Math.max(0, Math.floor((now - at) / 1000));
  if (sec < 5) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  return `${Math.floor(min / 60)} hr ago`;
}
