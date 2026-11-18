import * as React from "react";
import {
  Activity,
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
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { cn } from "@accel/ui/lib/utils";
import {
  behaviourTotal,
  contextMultiplier,
  scoreOf,
  type EntityKind,
  type Situation,
} from "./data";
import { keyFrame, riskBand, scoreTextClass } from "./helpers";

/* ─── Risk band + score ─────────────────────────────────────────────────── */

/** High risk (80+) · Elevated (50–79) · Low risk (below 50) — same bands as the drawer's risk panel. */
export function RiskBandBadge({ situation }: { situation: Situation }) {
  const band = riskBand(scoreOf(situation));
  return (
    <StatusBadge data-slot="dip-risk-band-badge" tone={band.tone}>
      {band.label}
    </StatusBadge>
  );
}

/** The big number on the left of a card — "88 / Risk". */
export function RiskScore({ situation, size = "default" }: { situation: Situation; size?: "default" | "lg" }) {
  const score = scoreOf(situation);
  return (
    <div data-slot="dip-risk-score" className="flex flex-col items-center justify-center text-center">
      <span
        className={cn(
          "font-mono font-bold leading-none tabular-nums",
          size === "lg" ? "text-4xl" : "text-2xl",
          scoreTextClass(score)
        )}
      >
        {score}
      </span>
      <span className="mt-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Risk</span>
    </div>
  );
}

/* ─── Chips ─────────────────────────────────────────────────────────────── */

/** Behaviour (the "what") and context (the "where and when") chips on a card. */
export function FactorChips({ situation, max = 5 }: { situation: Situation; max?: number }) {
  const chips = [
    ...situation.behaviour.map((f) => ({ key: `b-${f.label}`, icon: Activity, text: f.label })),
    ...situation.context
      .filter((f) => f.multiplier !== 1)
      .map((f) => ({ key: `c-${f.label}`, icon: isTimeContext(f.label) ? Clock : MapPin, text: f.label })),
  ];
  const shown = chips.slice(0, max);
  const rest = chips.length - shown.length;
  return (
    <div data-slot="dip-factor-chips" className="flex flex-wrap gap-1.5">
      {shown.map((c) => (
        <Badge key={c.key} variant="outline" className="gap-1 font-medium text-muted-foreground">
          <c.icon className="size-3" />
          {c.text}
        </Badge>
      ))}
      {rest > 0 && (
        <Badge variant="outline" className="font-medium text-muted-foreground">
          +{rest}
        </Badge>
      )}
    </div>
  );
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

/* ─── Score breakdown ───────────────────────────────────────────────────── */

/** Behaviour points + context multipliers, ending in the formula that gives the score. */
export function ScoreBreakdown({ situation }: { situation: Situation }) {
  const base = behaviourTotal(situation);
  const mult = contextMultiplier(situation);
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
              <span className="font-mono font-semibold tabular-nums text-foreground">+{f.points}</span>
            </div>
            <Progress value={(f.points / maxPoints) * 100} aria-label={`${f.label}: ${f.points} points`} className="h-1.5 bg-muted" />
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
                  "font-mono font-semibold tabular-nums",
                  f.multiplier > 1 ? "text-severity-critical" : f.multiplier < 1 ? "text-success" : "text-muted-foreground"
                )}
              >
                ×{f.multiplier.toFixed(2)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2.5 font-mono text-sm text-muted-foreground">
        <span>
          Behaviour <strong className="text-foreground">{base}</strong> × context{" "}
          <strong className="text-foreground">{mult.toFixed(2)}</strong>
        </span>
        <span>
          = <strong className={cn("text-md", scoreTextClass(scoreOf(situation)))}>{scoreOf(situation)}</strong>
        </span>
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

export function EntityGrid({ situation }: { situation: Situation }) {
  return (
    <div data-slot="dip-entity-grid" className="grid gap-2 sm:grid-cols-2">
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
