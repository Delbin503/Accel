import * as React from "react";
import { Cell, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "../ui/chart";
import { CHART_PALETTE, useAnimateOnMount } from "./palette";
import { cn } from "../../lib/utils";

export interface DonutDatum {
  name: string;
  value: number;
  /** Optional explicit slice color (falls back to the chart palette). */
  color?: string;
}

export interface DonutChartProps {
  data: DonutDatum[];
  /** Optional node rendered in the donut hole (e.g. a total). */
  centerLabel?: React.ReactNode;
  /** `sm` is a 96px donut for inside a KPI-sized card; `default` is 224px. */
  size?: "default" | "sm";
  className?: string;
}

// Added `size` so a donut fits inside a dashboard stat card (the 224px chart
// is too tall for a 172px card). Ring thickness stays in proportion.
const DONUT_SIZES = {
  default: { box: "h-56", inner: 60 },
  sm: { box: "h-24", inner: 28 },
} as const;

/** Token-styled donut/pie chart with an optional center label. */
function DonutChart({ data, centerLabel, size = "default", className }: DonutChartProps) {
  const dims = DONUT_SIZES[size];
  const animate = useAnimateOnMount();
  const config: ChartConfig = Object.fromEntries(
    data.map((d, i) => [d.name, { label: d.name, color: d.color ?? CHART_PALETTE[i % CHART_PALETTE.length] }])
  );
  return (
    <div data-slot="donut-chart" data-size={size} className={cn("relative", className)}>
      <ChartContainer config={config} className={cn("mx-auto aspect-square", dims.box)}>
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={dims.inner} strokeWidth={2} isAnimationActive={animate}>
            {data.map((d, i) => (
              <Cell key={d.name} fill={d.color ?? CHART_PALETTE[i % CHART_PALETTE.length]} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      {centerLabel && (
        <div data-slot="donut-chart-center-label" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {centerLabel}
        </div>
      )}
    </div>
  );
}

export { DonutChart };
