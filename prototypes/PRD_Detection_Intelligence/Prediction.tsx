import * as React from "react";
import { ArrowRight, Footprints } from "lucide-react";
import { Badge } from "@accel/ui/components/ui/badge";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { cn } from "@accel/ui/lib/utils";
import type { Situation } from "./data";

/* PROTOTYPE-ONLY values. The prediction comes from re-ID tracks and needs the
   CV team's trajectory model; here it is mock data in `data.ts`. */

/** Where the tracked subject is likely to go next: headline, route, why, and the alternative. */
export function PredictionCard({ situation: s }: { situation: Situation }) {
  const p = s.prediction;

  if (!p) {
    return (
      <div
        data-slot="dip-prediction-none"
        className="flex items-center gap-2.5 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground"
      >
        <Footprints className="size-4 shrink-0" aria-hidden />
        No prediction — nobody is being tracked in this situation right now.
      </div>
    );
  }

  return (
    <div data-slot="dip-prediction" className="space-y-3 rounded-lg border border-violet/30 bg-violet/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {p.subject} · {p.within}
          </p>
          <p className="mt-0.5 text-md font-semibold text-foreground">{p.headline}</p>
        </div>
        <StatusBadge tone={p.likelihood === "likely" ? "violet" : "neutral"} className="shrink-0">
          {p.likelihood === "likely" ? "Likely" : "Possible"}
        </StatusBadge>
      </div>

      <ol data-slot="dip-prediction-path" aria-label="Expected route" className="flex flex-wrap items-center gap-1.5">
        {p.path.map((place, i) => {
          const last = i === p.path.length - 1;
          return (
            <React.Fragment key={place}>
              {i > 0 && <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
              <li>
                <Badge
                  variant="outline"
                  className={cn("font-medium", last && "border-violet/30 bg-violet/10 text-foreground")}
                >
                  {i === 0 ? `Now: ${place}` : place}
                </Badge>
              </li>
            </React.Fragment>
          );
        })}
      </ol>

      <p className="text-sm leading-relaxed text-foreground">{p.basis}</p>
      {p.alternative && <p className="text-xs text-muted-foreground">{p.alternative}</p>}
      <p className="text-xs text-muted-foreground">From re-ID tracks · updates as they move. A prediction, not a fact.</p>
    </div>
  );
}
