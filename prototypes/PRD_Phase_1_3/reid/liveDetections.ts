/* Live detections now come from the app-wide store (the top bar's alerts button
   raises them on every page); re-exported here for the Re-ID files. */
export { agoLabel, plainSummary, useLiveDetectionsStore, type LiveDetection } from "@/stores/useLiveDetectionsStore";

/** Where the Detection Feed opens a given event's details drawer. */
export const feedDrawerPath = (eventId: string) => `/reid/detections?event=${encodeURIComponent(eventId)}`;
