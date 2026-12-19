import * as React from "react";
import {
  Car,
  Clock,
  MapPin,
  Package,
  ShieldX,
  User,
  Video,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@accel/ui/components/ui/badge";
import { Progress } from "@accel/ui/components/ui/progress";
import { SeverityBadge } from "@/pages/detection-feed/shared";
import { cn } from "@accel/ui/lib/utils";
import { type EntityKind, type Situation } from "./data";
import { keyFrame, severityOf } from "./helpers";

/* ─── Severity ──────────────────────────────────────────────────────────── */

/** Critical / Medium / Low — the Detection Feed's own severity badge. */
export function SituationSeverityBadge({ situation }: { situation: Situation }) {
  return <SeverityBadge severity={severityOf(situation)} />;
}

function isTimeContext(label: string) {
  return /hour|shift/i.test(label);
}

/* ─── Key frame ─────────────────────────────────────────────────────────── */

export function SituationThumb({ situation, className }: { situation: Situation; className?: string }) {
  const frame = keyFrame(situation);
  return (
    <div
      data-slot="dip-situation-thumb"
      className={cn("relative overflow-hidden rounded-md bg-media", className)}
    >
      {frame ? (
        <img src={frame} alt={`${situation.cameras[0]} — ${situation.title}`} className="absolute inset-0 size-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-media-foreground/85">
          <Video className="size-5" aria-hidden />
        </div>
      )}
      <span className="absolute bottom-1 left-1 rounded-sm bg-scrim/60 px-1 py-px font-mono text-3xs text-media-foreground/85">
        {situation.cameras.join(" · ")}
      </span>
    </div>
  );
}

/* ─── What drove it ───────────────────────────────────────────────────── */

const WEIGHT = (points: number) => (points >= 30 ? "Strong" : points >= 15 ? "Moderate" : "Light");

/** Behaviour (what they're doing, by weight) and context (where and when, raising or lowering the alert). No score numbers. */
export function ScoreBreakdown({ situation }: { situation: Situation }) {
  const maxPoints = Math.max(40, ...situation.behaviour.map((f) => f.points));
  return (
    <div data-slot="dip-score-breakdown" className="space-y-4">
      <div className="space-y-3">
        <p className="text-xs font-semibold text-foreground">Behaviour · what they're doing</p>
        {situation.behaviour.map((f) => (
          <div key={f.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">
                <span className="font-medium text-foreground">{f.label}</span>
                <span className="text-muted-foreground"> · {f.detail}</span>
              </span>
              <span className="text-xs font-semibold text-muted-foreground">{WEIGHT(f.points)}</span>
            </div>
            <Progress value={(f.points / maxPoints) * 100} aria-label={`${f.label}: ${WEIGHT(f.points).toLowerCase()} signal`} className="h-1.5 bg-muted" />
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-foreground">Context · where and when</p>
        {situation.context.map((f) => {
          const Icon = isTimeContext(f.label) ? Clock : MapPin;
          return (
            <div key={f.label} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="font-medium text-foreground">{f.label}</span>
                  <span className="text-muted-foreground"> · {f.detail}</span>
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-xs font-semibold",
                  f.multiplier > 1 ? "text-severity-critical" : f.multiplier < 1 ? "text-success" : "text-muted-foreground"
                )}
              >
                {f.multiplier > 1 ? "Raises it" : f.multiplier < 1 ? "Lowers it" : "No effect"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Correlation rule ──────────────────────────────────────────────────── */

export function RuleMatch({ situation }: { situation: Situation }) {
  return (
    <div data-slot="dip-rule-match" className="flex flex-wrap items-center gap-1.5 text-sm">
      {situation.rule.parts.map((p, i) => (
        <React.Fragment key={p}>
          {i > 0 && <span className="text-muted-foreground">+</span>}
          <Badge variant="outline" className="font-medium">{p}</Badge>
        </React.Fragment>
      ))}
      <span className="text-muted-foreground">=</span>
      <span className="font-semibold text-foreground">{situation.rule.conclusion}</span>
    </div>
  );
}

/* ─── Entities (the object graph) ───────────────────────────────────────── */

const ENTITY_ICON: Record<EntityKind, LucideIcon> = {
  person: User,
  zone: MapPin,
  object: Package,
  vehicle: Car,
  permission: ShieldX,
  time: Clock,
};

export function EntityGrid({ situation, className }: { situation: Situation; className?: string }) {
  return (
    <div data-slot="dip-entity-grid" className={cn("grid gap-2 sm:grid-cols-2", className)}>
      {situation.entities.map((e) => {
        const Icon = ENTITY_ICON[e.kind];
        return (
          <div key={`${e.kind}-${e.label}`} className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xs font-semibold uppercase tracking-wider text-muted-foreground">{e.kind}</span>
              <span className="block text-sm font-medium text-foreground">{e.label}</span>
              <span className="block text-xs text-muted-foreground">{e.detail}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
