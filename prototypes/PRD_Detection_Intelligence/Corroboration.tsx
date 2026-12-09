import * as React from "react";
import { Bot, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { NearbyResult, Situation } from "./data";
import { CORROBORATION_LABEL, corroborationOf, type CorroborationLevel } from "./helpers";

/* PROTOTYPE-ONLY. The corroboration agent is simulated: "Check again" waits a
   moment and shows the same mock results. In the real product the agent looks
   for the same person or vehicle (re-ID) on the cameras mapped next to the area. */

const LEVEL_TONE: Record<CorroborationLevel, "success" | "info" | "warning"> = {
  strong: "success",
  partial: "info",
  single: "warning",
};

const RESULT: Record<NearbyResult, { tone: "success" | "neutral" | "warning"; label: string }> = {
  confirms: { tone: "success", label: "Confirms" },
  "no-sighting": { tone: "neutral", label: "Nothing seen" },
  "no-view": { tone: "warning", label: "Can't see" },
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Badge for the drawer's Corroboration section title. */
export function CorroborationBadge({ situation }: { situation: Situation }) {
  const { level } = corroborationOf(situation);
  return <StatusBadge tone={LEVEL_TONE[level]}>{CORROBORATION_LABEL[level]}</StatusBadge>;
}

/**
 * How many independent cameras and models back the situation, and what the
 * corroboration agent found on the cameras next to it.
 */
/* `showNote={false}` drops the footnote (the mobile alert screen has no room for it). */
export function CorroborationPanel({ situation: s, showNote = true }: { situation: Situation; showNote?: boolean }) {
  const c = corroborationOf(s);
  const own = new Set(s.signals.map((x) => x.camera)).size;
  const [checking, setChecking] = React.useState(false);
  const [checkedAt, setCheckedAt] = React.useState("1 min ago");

  React.useEffect(() => {
    if (!checking) return;
    const t = window.setTimeout(() => {
      setChecking(false);
      setCheckedAt("just now");
    }, 1600);
    return () => window.clearTimeout(t);
  }, [checking]);

  return (
    <div data-slot="dip-corroboration" className="space-y-3">
      <div data-slot="dip-corroboration-summary" className="rounded-lg border border-border bg-card p-4">
        <p className="text-md font-semibold text-foreground">
          Confirmed by {plural(c.cameras, "camera")} · {plural(c.models, "model")}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {plural(own, "camera")} in this situation
          {c.nearbyConfirms > 0 && ` + ${plural(c.nearbyConfirms, "nearby camera")} the agent found`}.{" "}
          {c.level === "single"
            ? "Only one source has seen it — check the footage before acting."
            : c.level === "partial"
              ? "More than one source, but not independent on both counts."
              : "Independent cameras and models agree."}
        </p>
      </div>

      <div data-slot="dip-corroboration-agent" className="rounded-lg border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
          <Bot className="size-4 shrink-0 text-violet" aria-hidden />
          <div className="min-w-0 flex-1" aria-live="polite">
            {checking ? (
              <span className="flex items-center gap-1.5 text-sm text-foreground">
                <LoaderCircle className="size-3.5 animate-spin text-muted-foreground" aria-hidden />
                Checking {s.nearby.map((n) => n.camera).join(", ")}…
              </span>
            ) : s.nearby.length ? (
              <>
                <p className="text-md font-semibold text-foreground">Nearby camera check</p>
                <p className="text-sm text-muted-foreground">{plural(s.nearby.length, "camera")} · {checkedAt}</p>
              </>
            ) : (
              <span className="text-sm text-muted-foreground">No cameras are mapped next to {s.areaDisplay}.</span>
            )}
          </div>
          {s.nearby.length > 0 && (
            <Button size="sm" variant="ghost" className="gap-1.5" disabled={checking} onClick={() => setChecking(true)}>
              <RefreshCw className="size-3.5" aria-hidden />
              Check again
            </Button>
          )}
        </div>

        {s.nearby.length > 0 && (
          <ul className="divide-y divide-border">
            {s.nearby.map((n) => (
              <li key={n.camera} className="flex items-start gap-3 px-3 py-2.5">
                {checking ? (
                  <span className="flex-1 space-y-1.5 py-0.5" aria-hidden>
                    <Skeleton className="h-3 w-1/3" />
                    <Skeleton className="h-3 w-3/4" />
                  </span>
                ) : (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">
                        <span className="font-mono">{n.camera}</span> · {n.place}
                      </span>
                      <span className="block text-xs text-muted-foreground">{n.detail}</span>
                    </span>
                    <StatusBadge tone={RESULT[n.result].tone} className="shrink-0">
                      {RESULT[n.result].label}
                    </StatusBadge>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {showNote && <p className="text-xs text-muted-foreground">
        The agent looks for the same person or vehicle on the cameras next to {s.areaDisplay}. It only reads footage — you decide.
      </p>}
    </div>
  );
}
