import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Progress } from "@accel/ui/components/ui/progress";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { Banner } from "@accel/ui/components/shared/Banner";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { AreaChart } from "@accel/ui/components/charts/AreaChart";
import { cn } from "@accel/ui/lib/utils";
import { ALERT_AT, CLEAR_BELOW, USE_CASE_LABEL, formatMinutes, lifecycleOf, scoreOf, type Lifecycle, type Situation } from "./data";
import { riskBand, riskStats, scoreTextClass } from "./helpers";

const LIFECYCLE_NOTE: Record<Lifecycle, string> = {
  rising: `Above ${ALERT_AT} and still climbing`,
  active: `Above ${ALERT_AT} — alerting`,
  cooling: `Alerted earlier · clears below ${CLEAR_BELOW}`,
  watching: `Below ${ALERT_AT} — no alert raised`,
  cleared: `Below ${CLEAR_BELOW} — cleared`,
};

const BAR_FILL: Record<"critical" | "warning" | "success", string> = {
  critical: "[&_[data-slot=progress-indicator]]:bg-severity-critical",
  warning: "[&_[data-slot=progress-indicator]]:bg-warning",
  success: "[&_[data-slot=progress-indicator]]:bg-success",
};

const CHART_COLOR: Record<"critical" | "warning" | "success", string> = {
  critical: "var(--severity-critical)",
  warning: "var(--warning)",
  success: "var(--success)",
};

/* ─── Risk score ────────────────────────────────────────────────────────── */

/** 0–100 bar with the clear (50) and alert (80) lines marked under it. */
function ScoreScale({ score }: { score: number }) {
  const band = riskBand(score);
  return (
    <div data-slot="dip-score-scale" className="space-y-1.5">
      <div className="relative">
        <Progress value={score} aria-label={`Risk score ${score} of 100`} className={cn("h-2 bg-muted", BAR_FILL[band.tone])} />
        <span className="absolute -top-1 left-1/2 h-4 w-px bg-success" aria-hidden />
        <span className="absolute -top-1 left-[80%] h-4 w-px bg-severity-critical" aria-hidden />
      </div>
      <div className="relative h-4 font-mono text-2xs text-muted-foreground">
        <span className="absolute left-0">0</span>
        <span className="absolute left-1/2 -translate-x-1/2 text-success">{CLEAR_BELOW} clears</span>
        <span className="absolute left-[80%] -translate-x-1/2 text-severity-critical">{ALERT_AT} alert</span>
        <span className="absolute right-0">100</span>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div data-slot="dip-risk-stat" className="min-w-0 px-3 py-2.5">
      <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-mono text-md font-semibold tabular-nums text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function RiskScorePanel({ situation: s }: { situation: Situation }) {
  const score = scoreOf(s);
  const band = riskBand(score);
  const stats = riskStats(s);
  const Trend = stats.delta > 0 ? ArrowUpRight : stats.delta < 0 ? ArrowDownRight : Minus;

  return (
    <div data-slot="dip-risk-panel" className="space-y-4 rounded-lg border border-border bg-card p-4">
      {/* Score + band + trend */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <p className="flex items-baseline gap-1">
            <span className={cn("font-mono text-4xl font-bold leading-none tabular-nums", scoreTextClass(score))}>{score}</span>
            <span className="font-mono text-sm text-muted-foreground">/ 100</span>
          </p>
          <div className="space-y-1">
            <StatusBadge tone={band.tone}>{band.label}</StatusBadge>
            <p className="text-xs text-muted-foreground">{LIFECYCLE_NOTE[lifecycleOf(s)]}</p>
          </div>
        </div>
        <div
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-xs font-semibold",
            stats.delta > 0 ? "bg-severity-critical/15 text-severity-critical" : stats.delta < 0 ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
          )}
        >
          <Trend className="size-3.5" />
          {stats.delta > 0 ? "+" : ""}
          {stats.delta} since {stats.deltaSince}
        </div>
      </div>

      <ScoreScale score={score} />

      {/* Key numbers */}
      <div className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border">
        <Stat label="Peak" value={stats.peak} sub={`at ${stats.peakAt}`} />
        <Stat
          label={`Over ${ALERT_AT} since`}
          value={stats.firstAlertAt ?? "—"}
          sub={stats.firstAlertAt ? undefined : "Never alerted"}
        />
        <Stat label="Developing" value={formatMinutes(s.minutes)} sub={`from ${s.startedAt}`} />
      </div>

      {/* Trend */}
      <div>
        <p className="mb-1 text-xs font-semibold text-foreground">Risk over time</p>
        <AreaChart
          className="h-36"
          data={s.history}
          xKey="t"
          series={[{ key: "score", label: "Risk score", color: CHART_COLOR[band.tone] }]}
          yAxis={{ show: true, domain: [0, 100], ticks: [0, CLEAR_BELOW, ALERT_AT, 100], width: 28 }}
          referenceLines={[
            { y: ALERT_AT, color: "var(--severity-critical)" },
            { y: CLEAR_BELOW, color: "var(--success)" },
          ]}
          dots
        />
      </div>
    </div>
  );
}

/* ─── Recommendation ────────────────────────────────────────────────────── */

const PRIORITY: Record<Lifecycle, { tone: "critical" | "warning" | "info" | "success"; title: string; text: string }> = {
  rising: { tone: "critical", title: "Respond now.", text: "Risk is still climbing." },
  active: { tone: "critical", title: "Respond now.", text: "This is above the alert line." },
  cooling: { tone: "warning", title: "Follow up.", text: "Risk is falling — confirm it's resolved before it clears." },
  watching: { tone: "info", title: "Keep watching.", text: "No alert yet — act if it rises." },
  cleared: { tone: "success", title: "No action needed.", text: "Normal for this place and time." },
};

/** Suggested next steps, as a checklist the operator ticks off. Resets per situation (keyed by the caller). */
export function RecommendationPanel({ situation: s }: { situation: Situation }) {
  const [done, setDone] = React.useState<Set<number>>(new Set());
  const p = PRIORITY[lifecycleOf(s)];
  const toggle = (i: number) =>
    setDone((d) => {
      const next = new Set(d);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div data-slot="dip-recommendation" className="space-y-3">
      <Banner tone={p.tone} title={p.title} size="sm">
        {p.text}
      </Banner>
      <ol className="divide-y divide-border rounded-lg border border-border bg-card">
        {s.recommendation.map((step, i) => {
          const id = `${s.id}-step-${i}`;
          const checked = done.has(i);
          return (
            <li key={id} className="flex items-start gap-3 px-3 py-2.5">
              <span
                className={cn(
                  "mt-px flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-2xs font-bold",
                  i === 0 && !checked ? "bg-primary-fill text-primary-foreground" : "bg-muted text-muted-foreground"
                )}
                aria-hidden
              >
                {i + 1}
              </span>
              <label htmlFor={id} className={cn("min-w-0 flex-1 cursor-pointer text-sm leading-relaxed", checked ? "text-muted-foreground line-through" : "text-foreground")}>
                {step}
              </label>
              <Checkbox id={id} checked={checked} onCheckedChange={() => toggle(i)} className="mt-0.5" />
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        Suggested from the {USE_CASE_LABEL[s.useCase].toLowerCase()} SOP and what DIP saw. Tick steps as you go — you decide.
      </p>
    </div>
  );
}
