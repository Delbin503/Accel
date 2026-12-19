import { useIncidentCasesStore } from "@/stores/useIncidentCasesStore";
import type { IncidentCase } from "@/types/incidents";

/* PROTOTYPE-ONLY. Each prototype is its own page with its own in-memory stores,
   so a case raised on one (the dashboard's Re-ID map) would be gone by the time
   the Incident Cases prototype loads. The raising page writes the case to
   sessionStorage and opens Incident Cases on it; Incident Cases adds any
   carried cases to its store before it renders. */

const KEY = "accel-proto-carried-cases";

function read(): IncidentCase[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as IncidentCase[]) : [];
  } catch {
    return [];
  }
}

/**
 * A case ID no page's own counter will hand out: each page numbers new cases
 * from CASE-2026-0143 up, so carried cases take a number from 5000 up.
 */
export function carriedCaseId(): string {
  const used = new Set(read().map((c) => c.id));
  let n = 5000 + (Date.now() % 4000);
  while (used.has(`CASE-2026-${n}`)) n++;
  return `CASE-2026-${n}`;
}

/** Keeps a case for the next prototype page to pick up (newest first). */
export function carryCase(c: IncidentCase) {
  sessionStorage.setItem(KEY, JSON.stringify([c, ...read().filter((x) => x.id !== c.id)]));
}

/** Adds every carried case the store doesn't have yet. Call before the first render. */
export function restoreCarriedCases() {
  const carried = read();
  if (carried.length === 0) return;
  useIncidentCasesStore.setState((s) => ({
    cases: [...carried.filter((c) => !s.cases.some((x) => x.id === c.id)), ...s.cases],
  }));
}
