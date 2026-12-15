import * as React from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { DonutChart } from "@accel/ui/components/charts/DonutChart";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { cn } from "@accel/ui/lib/utils";
import { type VisitorStats } from "./visitorStats";

/* A split count reads as a fraction inside a KPI card — "168 / 163" looks like
   168 out of 163, not two categories. These cards name each side, give it its
   own colour, and show the balance as a bar. */

type StatTone = "primary" | "success" | "warning" | "info" | "violet" | "muted";

const TONE_BAR: Record<StatTone, string> = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-info",
  violet: "bg-violet",
  muted: "bg-muted-foreground",
};

/* Same shell as the shared KpiCard (components/shared/KpiCard.tsx): accent dot
   beside a sentence-case label, neutral values, no coloured top stroke. Fixed
   height — tall enough for the four-part Race card, which was clipping its bar
   at 152px — so all five cards and their bars line up across the strip. */
const StatShell = React.forwardRef<HTMLDivElement, {
  label: string;
  meta?: React.ReactNode;
  accent: StatTone;
  className?: string;
  children: React.ReactNode;
}>(({ label, meta, accent, className, children }, ref) => {
  /* "muted" means a card whose parts carry the colour themselves — the header
     dot stays neutral rather than repeating the first part's colour. */
  return (
    <div data-slot="stat-shell" ref={ref} className={cn("relative flex h-[172px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card p-4", className)}>
      <div className="flex min-w-0 items-center gap-2">
        <span className={cn("size-1.5 shrink-0 rounded-full", accent === "muted" ? "bg-muted-foreground/40" : TONE_BAR[accent])} />
        <span className="min-w-0 flex-1 truncate text-base font-medium text-muted-foreground">{label}</span>
        {meta && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{meta}</span>}
      </div>
      {children}
    </div>
  );
});
StatShell.displayName = "StatShell";

function SingleStat({ label, value, sub, accent }: {
  label: string; value: number; sub?: string; accent: StatTone;
}) {
  return (
    <StatShell label={label} accent={accent}>
      <p className="mt-2 text-2xl font-semibold leading-tight tracking-tight tabular-nums text-foreground">{value}</p>
      {sub && <p className="mt-auto pt-2 text-xs leading-tight text-muted-foreground">{sub}</p>}
    </StatShell>
  );
}

interface StatPart {
  label: string;
  value: number;
  tone: StatTone;
}

/** Rough px per character of an uppercase card label, to tell whether "N total" fits beside it. */
const LABEL_CHAR_PX = 8;
const TOTAL_PX = 64;

/**
 * Two to four named parts of one total, each with its share; the bar shows the
 * balance. `stacked` lists the parts as rows, for a card a status-card wide.
 */
function SplitStat({ label, parts, stacked, className }: { label: string; parts: StatPart[]; stacked?: boolean; className?: string }) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  const share = (v: number) => (total === 0 ? 100 / parts.length : (v / total) * 100);
  const many = parts.length > 2;

  // A narrow card keeps its title on one line by dropping "N total" (the title attribute keeps it).
  const ref = React.useRef<HTMLDivElement>(null);
  const [showTotal, setShowTotal] = React.useState(true);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || !stacked) return;
    const ro = new ResizeObserver(([entry]) => setShowTotal(entry.contentRect.width >= label.length * LABEL_CHAR_PX + TOTAL_PX));
    ro.observe(el);
    return () => ro.disconnect();
  }, [stacked, label]);

  return (
    <StatShell ref={ref} label={label} accent="muted" meta={showTotal ? `${total} total` : undefined} className={className}>
      {stacked ? (
        <ul className="mb-2.5 mt-2 flex flex-col gap-1.5" title={`${total} total`}>
          {parts.map((part) => (
            <li key={part.label} className="flex items-baseline gap-2">
              <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground">
                <span className={cn("size-1.5 shrink-0 rounded-full", TONE_BAR[part.tone])} />
                <span className="truncate">{part.label}</span>
              </span>
              <span className="shrink-0 text-md font-semibold leading-none tabular-nums text-foreground">{part.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2 flex items-stretch gap-3">
          {parts.map((part, i) => (
            <div key={part.label} className={cn("min-w-0 flex-1", i > 0 && "border-l border-border pl-3")}>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className={cn("size-1.5 shrink-0 rounded-full", TONE_BAR[part.tone])} />
                <span className="truncate">{part.label}</span>
              </p>
              <p className={cn("mt-1 font-semibold leading-tight tracking-tight tabular-nums text-foreground", many ? "text-xl" : "text-2xl")}>{part.value}</p>
              <p className="mt-1 text-2xs text-muted-foreground">{Math.round(share(part.value))}%</p>
            </div>
          ))}
        </div>
      )}

      {/* The balance, so the split reads without doing the arithmetic. Hovering a
          part gives its count and share, as the Recordings storage bar does; each
          part is a taller hover target than the bar it draws. */}
      <div className="mt-auto flex shrink-0 gap-px">
        {parts.map((part, i) => (
          <Tooltip key={part.label}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={`${part.label}: ${part.value}, ${Math.round(share(part.value))}%`}
                className="group/part flex h-3 min-w-0 items-center rounded-none border-0 p-0 hover:bg-transparent"
                style={{ width: `${share(part.value)}%` }}
              >
                <span className={cn(
                  "h-1.5 w-full transition-all group-hover/part:h-2",
                  i === 0 && "rounded-l-full",
                  i === parts.length - 1 && "rounded-r-full",
                  TONE_BAR[part.tone]
                )} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span className="flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", TONE_BAR[part.tone])} />
                <span className="font-semibold">{part.label} · {part.value}</span>
                <span className="text-muted-foreground">· {Math.round(share(part.value))}% of {total}</span>
              </span>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </StatShell>
  );
}

/* Dashboard layout: occupancy in one card, and Gender / Age group / Race in
   one card that switches between them — two cards instead of five in a row. */

const TONE_FILL: Record<StatTone, string> = {
  primary: "var(--primary)",
  success: "var(--success)",
  warning: "var(--warning)",
  info: "var(--info)",
  violet: "var(--violet)",
  muted: "var(--muted-foreground)",
};

/** Visitors inside now, with the period's entries and exits listed under it. */
function OccupancyStat({ stats, className }: { stats: VisitorStats; className?: string }) {
  const flow = [
    { label: "Entries", value: stats.entries, Icon: ArrowDownLeft, tone: "text-success" },
    { label: "Exits", value: stats.exits, Icon: ArrowUpRight, tone: "text-warning" },
  ];
  return (
    <StatShell label="Visitors inside" accent="primary" className={className}>
      <p className="mt-2 text-2xl font-semibold leading-tight tracking-tight tabular-nums text-foreground">{stats.inside}</p>
      <ul data-slot="occupancy-flow" className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {flow.map(({ label, value, Icon, tone }) => (
          <li key={label} className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            <Icon className={cn("size-3.5 shrink-0", tone)} aria-hidden="true" />
            <span className="truncate">{label}</span>
            <span className="font-semibold tabular-nums text-foreground">{value}</span>
          </li>
        ))}
      </ul>
    </StatShell>
  );
}

type Breakdown = "gender" | "age" | "race";
const BREAKDOWNS: { key: Breakdown; label: string }[] = [
  { key: "gender", label: "Gender" },
  { key: "age", label: "Age group" },
  { key: "race", label: "Race" },
];

function breakdownParts(stats: VisitorStats, key: Breakdown): StatPart[] {
  if (key === "gender") return [
    { label: "Male", value: stats.male, tone: "info" },
    { label: "Female", value: stats.female, tone: "violet" },
  ];
  if (key === "age") return [
    { label: "Adult", value: stats.adult, tone: "warning" },
    { label: "Child", value: stats.child, tone: "info" },
    { label: "Elderly", value: stats.elderly, tone: "violet" },
  ];
  return [
    { label: "Chinese", value: stats.chinese, tone: "info" },
    { label: "Malay", value: stats.malay, tone: "success" },
    { label: "Indian", value: stats.indian, tone: "warning" },
    { label: "Others", value: stats.others, tone: "muted" },
  ];
}

/** One breakdown: a small donut with the total in the middle, and its legend. */
function BreakdownChart({ parts }: { parts: StatPart[] }) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  const share = (v: number) => (total === 0 ? 0 : Math.round((v / total) * 100));
  return (
    <div data-slot="visitor-profile-chart" className="flex min-h-0 min-w-0 flex-1 items-center gap-3">
      <DonutChart
        size="sm"
        className="shrink-0"
        data={parts.map((p) => ({ name: p.label, value: p.value, color: TONE_FILL[p.tone] }))}
        centerLabel={<span className="text-base font-semibold tabular-nums text-foreground">{total}</span>}
      />
      {/* Its own container: a narrow legend (three columns in a smaller card)
          drops the % column so the labels keep their room. */}
      <ul data-slot="visitor-profile-legend" className="@container/legend flex min-w-0 max-w-md flex-1 flex-col gap-1.5">
        {parts.map((part) => (
          <li key={part.label} title={`${part.label}: ${part.value}, ${share(part.value)}%`} className="flex items-baseline gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn("size-1.5 shrink-0 rounded-full", TONE_BAR[part.tone])} />
              <span className="truncate">{part.label}</span>
            </span>
            <span className="shrink-0 text-md font-semibold leading-none tabular-nums text-foreground">{part.value}</span>
            <span className="hidden w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground @[9rem]/legend:inline-block">{share(part.value)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Gender / Age group / Race in one card. Wide enough (42rem inside), all three sit side
 * by side; narrower, a switcher shows one at a time. The card is its own
 * container so it reacts to its width, not the window's.
 */
function DemographicsStat({ stats, className }: { stats: VisitorStats; className?: string }) {
  const [view, setView] = React.useState<Breakdown>("gender");
  const total = stats.male + stats.female;
  return (
    <div data-slot="stat-shell" role="group" aria-label="Visitor profile"
      className={cn("@container/profile relative h-[172px] min-w-0 overflow-hidden rounded-xl border border-border bg-card p-4", className)}>
      {/* All three, side by side */}
      <div data-slot="visitor-profile-columns" className="hidden h-full grid-cols-3 @2xl/profile:grid">
        {BREAKDOWNS.map((b, i) => (
          <section key={b.key} aria-label={b.label} className={cn("flex min-w-0 flex-col", i > 0 ? "border-l border-border pl-4" : "pr-4", i === 1 && "pr-4")}>
            <p className="truncate text-base font-medium text-muted-foreground">{b.label}</p>
            <BreakdownChart parts={breakdownParts(stats, b.key)} />
          </section>
        ))}
      </div>

      {/* One at a time, behind a switcher */}
      <div data-slot="visitor-profile-tabs" className="flex h-full flex-col @2xl/profile:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <SegmentedControl
            type="single"
            size="sm"
            value={view}
            onValueChange={(v) => v && setView(v as Breakdown)}
            aria-label="Visitor profile breakdown"
            className="mr-auto"
          >
            {BREAKDOWNS.map((b) => (
              <SegmentedControlItem key={b.key} value={b.key}>{b.label}</SegmentedControlItem>
            ))}
          </SegmentedControl>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{total} total</span>
        </div>
        <div className="mt-2 flex min-h-0 flex-1">
          <BreakdownChart key={view} parts={breakdownParts(stats, view)} />
        </div>
      </div>
    </div>
  );
}

export function VisitorKpis({
  stats,
  gridClassName = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3",
  wideClassName = "sm:col-span-2",
  statusColumns,
}: {
  stats: VisitorStats;
  /** Replaces the column layout — the dashboard sizes it by container instead. */
  gridClassName?: string;
  /** Lets the four-way Race card take two columns, so its parts don't crowd. */
  wideClassName?: string;
  /**
   * Dashboard layout: an occupancy card and one card that switches between
   * Gender / Age group / Race, across the status strip. Ignores the class props.
   */
  statusColumns?: boolean;
}) {
  if (statusColumns) {
    return (
      /* Wide: the occupancy card is exactly one status card wide (the strip above
         is 5 cards + 4 gaps + a 1px divider), and the profile card takes the rest.
         With gap-3, a 1 : 4 split from bases of 34px (the card's padding + border,
         which a border-box basis can't go below) and 193px lands on it. Medium
         containers split 2 : 3; narrow ones stack. */
      <div data-slot="visitor-kpis" className="grid grid-cols-1 gap-3 @md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @2xl:flex">
        <OccupancyStat stats={stats} className="@2xl:flex-[1_1_34px]" />
        <DemographicsStat stats={stats} className="@2xl:flex-[4_4_193px]" />
      </div>
    );
  }

  const cards = [
    <SingleStat
      key="Visitors Inside"
      label="Visitors inside"
      value={stats.inside}
      accent="primary"
    />,
    <SplitStat
      key="Visitor Count"
      label="Visitor count"
      parts={[
        { label: "Entries", value: stats.entries, tone: "success" },
        { label: "Exits", value: stats.exits, tone: "warning" },
      ]}
    />,
    <SplitStat
      key="Gender"
      label="Gender"
      parts={[
        { label: "Male", value: stats.male, tone: "info" },
        { label: "Female", value: stats.female, tone: "violet" },
      ]}
    />,
    <SplitStat
      key="Age Group"
      label="Age group"
      parts={[
        { label: "Adult", value: stats.adult, tone: "warning" },
        { label: "Child", value: stats.child, tone: "info" },
        { label: "Elderly", value: stats.elderly, tone: "violet" },
      ]}
    />,
    <SplitStat
      key="Race"
      label="Race"
      className={wideClassName}
      parts={[
        { label: "Chinese", value: stats.chinese, tone: "info" },
        { label: "Malay", value: stats.malay, tone: "success" },
        { label: "Indian", value: stats.indian, tone: "warning" },
        { label: "Others", value: stats.others, tone: "muted" },
      ]}
    />,
  ];

  return <div className={gridClassName}>{cards}</div>;
}
