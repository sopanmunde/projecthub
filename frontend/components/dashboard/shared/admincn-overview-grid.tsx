"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";

const EMERALD = "var(--chart-1)";
const ROYAL_BLUE = "var(--chart-2)";
const VIOLET = "var(--chart-3)";
const ROSE = "var(--chart-4)";
const EMERALD_MUTED = "var(--chart-5)";

export interface AdmincnOverviewProps {
  // Card 1: Stacked Emerald + Violet
  card1Title: string;
  card1Subtitle: string;
  card1Delta?: string;
  card1Data: { label: string; top: number; bottom: number }[];
  // Card 2: Blue Bar with track
  card2Title: string;
  card2Subtitle: string;
  card2Value: string | number;
  card2Delta?: string;
  card2Data: { label: string; value: number }[];
  // Card 3: Emerald Line + Dots
  card3Title: string;
  card3Subtitle: string;
  card3Value: string | number;
  card3Delta?: string;
  card3Data: { label: string; value: number }[];
  // Card 4: Rose Donut
  card4Title: string;
  card4Subtitle: string;
  card4CenterValue: string | number;
  card4CenterLabel: string;
  card4BottomValue: string | number;
  card4Delta?: string;
  card4Percent: number;
  // Card 5: Icon KPI (Emerald)
  card5Icon: LucideIcon;
  card5Title: string;
  card5Subtitle: string;
  card5Value: string | number;
  card5Delta?: string;
  // Card 6: Icon KPI (Blue/Rose)
  card6Icon: LucideIcon;
  card6Title: string;
  card6Subtitle: string;
  card6Value: string | number;
  card6Delta?: string;
  card6Positive?: boolean;
  // Bottom Left: Tall Bar + Split Report
  mainChartTitle: string;
  mainChartSubtitle: string;
  mainChartData: { label: string; value: number }[];
  reportTitle: string;
  reportSubtitle: string;
  reportLeftIcon: LucideIcon;
  reportLeftLabel: string;
  reportLeftValue: string | number;
  reportRightIcon: LucideIcon;
  reportRightLabel: string;
  reportRightValue: string | number;
  performanceLabel: string;
  performanceValue: number;
  // Bottom Right: Detail + Area Sparkline
  detailIcon: LucideIcon;
  detailTitle: string;
  detailValue: string | number;
  detailDelta?: string;
  detailRows: { label: string; value: string | number; delta?: string }[];
  detailTrendData: { label: string; value: number }[];
}

export function AdmincnOverviewGrid(props: AdmincnOverviewProps) {
  const maxBar = Math.max(...props.mainChartData.map((d) => d.value), 1);
  const donutData = [
    { name: "Active", value: Math.max(props.card4Percent, 5) },
    { name: "Rest", value: Math.max(100 - Math.max(props.card4Percent, 5), 0) },
  ];

  const Icon5 = props.card5Icon;
  const Icon6 = props.card6Icon;
  const ReportLeftIcon = props.reportLeftIcon;
  const ReportRightIcon = props.reportRightIcon;
  const DetailIcon = props.detailIcon;

  return (
    <div className="space-y-4">
      {/* Row 1: 6 AdminCN Mini-Chart & KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {/* Card 1: Stacked Pill Bars */}
        <Card className="overflow-hidden border-border bg-card pt-0 shadow-xs">
          <div aria-hidden="true" className="h-4 w-full shrink-0 bg-blue-700 dark:bg-blue-800" style={{ clipPath: "polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%)" }} />
          <CardContent className="flex h-full flex-col justify-between p-4 pt-3">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-bold tracking-tight">{props.card1Title}</span>
                {props.card1Delta && (
                  <span className="text-xs font-medium text-muted-foreground">{props.card1Delta}</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{props.card1Subtitle}</p>
            </div>
            <div className="mt-3 h-24 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={props.card1Data} barSize={8}>
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 11 }}
                  />
                  <Bar dataKey="bottom" stackId="a" fill={VIOLET} radius={[0, 0, 4, 4]} />
                  <Bar dataKey="top" stackId="a" fill={EMERALD} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Blue Bar Chart */}
        <Card className="overflow-hidden border-border bg-card pt-0 shadow-xs">
          <div aria-hidden="true" className="h-4 w-full shrink-0 bg-blue-800 dark:bg-blue-900" style={{ clipPath: "polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%)" }} />
          <CardContent className="flex h-full flex-col justify-between p-4 pt-3">
            <div>
              <p className="text-sm font-semibold">{props.card2Title}</p>
              <p className="text-xs text-muted-foreground">{props.card2Subtitle}</p>
            </div>
            <div className="my-2 h-20 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={props.card2Data} barSize={8}>
                  <Bar dataKey="value" fill={ROYAL_BLUE} radius={[4, 4, 4, 4]} background={{ fill: "var(--muted)", radius: 4 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-lg font-bold tabular-nums">{props.card2Value}</span>
              {props.card2Delta && <span className="text-xs font-medium text-emerald-500">{props.card2Delta}</span>}
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Emerald Line + Dots */}
        <Card className="overflow-hidden border-border bg-card pt-0 shadow-xs">
          <div aria-hidden="true" className="h-4 w-full shrink-0 bg-emerald-700 dark:bg-emerald-800" style={{ clipPath: "polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%)" }} />
          <CardContent className="flex h-full flex-col justify-between p-4 pt-3">
            <div>
              <p className="text-sm font-semibold">{props.card3Title}</p>
              <p className="text-xs text-muted-foreground">{props.card3Subtitle}</p>
            </div>
            <div className="my-2 h-20 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={props.card3Data}>
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={EMERALD}
                    strokeWidth={2}
                    dot={{ r: 3, fill: EMERALD, strokeWidth: 0 }}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-lg font-bold tabular-nums">{props.card3Value}</span>
              {props.card3Delta && <span className="text-xs font-medium text-emerald-500">{props.card3Delta}</span>}
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Rose Donut Ring */}
        <Card className="overflow-hidden border-border bg-card pt-0 shadow-xs">
          <div aria-hidden="true" className="h-4 w-full shrink-0 bg-red-700 dark:bg-red-800" style={{ clipPath: "polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%)" }} />
          <CardContent className="flex h-full flex-col justify-between p-4 pt-3">
            <div>
              <p className="text-sm font-semibold">{props.card4Title}</p>
              <p className="text-xs text-muted-foreground">{props.card4Subtitle}</p>
            </div>
            <div className="relative my-1 flex h-24 items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    innerRadius={28}
                    outerRadius={38}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                  >
                    <Cell fill={ROSE} />
                    <Cell fill="var(--muted)" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-bold leading-none tabular-nums">{props.card4CenterValue}</span>
                <span className="mt-0.5 text-[10px] text-muted-foreground">{props.card4CenterLabel}</span>
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-lg font-bold tabular-nums">{props.card4BottomValue}</span>
              {props.card4Delta && <span className="text-xs font-medium text-emerald-500">{props.card4Delta}</span>}
            </div>
          </CardContent>
        </Card>

        {/* Card 5: Icon KPI (Emerald) */}
        <Card className="overflow-hidden border-border bg-card pt-0 shadow-xs">
          <div aria-hidden="true" className="h-4 w-full shrink-0 bg-emerald-700 dark:bg-emerald-800" style={{ clipPath: "polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%)" }} />
          <CardContent className="flex h-full flex-col justify-between p-4 pt-3">
            <SquircleIcon icon={Icon5} tone="emerald" size="md" />
            <div className="my-3 space-y-0.5">
              <p className="text-sm font-semibold">{props.card5Title}</p>
              <p className="text-xs text-muted-foreground">{props.card5Subtitle}</p>
              <p className="pt-1 text-xl font-bold tabular-nums">{props.card5Value}</p>
            </div>
            {props.card5Delta && (
              <Badge variant="outline" className="w-fit border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-500">
                {props.card5Delta}
              </Badge>
            )}
          </CardContent>
        </Card>

        {/* Card 6: Icon KPI (Orange) */}
        <Card className="overflow-hidden border-border bg-card pt-0 shadow-xs">
          <div aria-hidden="true" className="h-4 w-full shrink-0 bg-orange-600 dark:bg-orange-700" style={{ clipPath: "polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%)" }} />
          <CardContent className="flex h-full flex-col justify-between p-4 pt-3">
            <SquircleIcon icon={Icon6} tone="blue" size="md" />
            <div className="my-3 space-y-0.5">
              <p className="text-sm font-semibold">{props.card6Title}</p>
              <p className="text-xs text-muted-foreground">{props.card6Subtitle}</p>
              <p className="pt-1 text-xl font-bold tabular-nums">{props.card6Value}</p>
            </div>
            {props.card6Delta && (
              <Badge
                variant="outline"
                className={
                  props.card6Positive
                    ? "w-fit border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-500"
                    : "w-fit border-rose-500/30 bg-rose-500/10 text-[11px] text-rose-500"
                }
              >
                {props.card6Delta}
              </Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Tall Emerald Bar + Report Split (8 cols) & Detail Area Chart (4 cols) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="shadow-xs lg:col-span-8">
          <CardContent className="grid gap-6 p-5 md:grid-cols-12">
            <div className="flex flex-col justify-between md:col-span-7">
              <div>
                <p className="text-base font-semibold">{props.mainChartTitle}</p>
                <p className="text-xs text-muted-foreground">{props.mainChartSubtitle}</p>
              </div>
              <div className="mt-4 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={props.mainChartData} margin={{ top: 18, right: 4, left: 4, bottom: 0 }}>
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={32}>
                      {props.mainChartData.map((entry, idx) => (
                        <Cell key={entry.label + idx} fill={entry.value === maxBar && maxBar > 0 ? EMERALD : EMERALD_MUTED} />
                      ))}
                      <LabelList dataKey="value" position="top" style={{ fontSize: 11, fill: "var(--foreground)", fontWeight: 600 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col justify-between border-t pt-4 md:col-span-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
              <div>
                <p className="text-base font-semibold">{props.reportTitle}</p>
                <p className="text-xs text-muted-foreground">{props.reportSubtitle}</p>
              </div>
              <div className="my-4 grid grid-cols-2 divide-x">
                <div className="flex flex-col items-center justify-center gap-1.5 pr-3 text-center">
                  <SquircleIcon icon={ReportLeftIcon} tone="rose" size="md" />
                  <span className="text-xs text-muted-foreground">{props.reportLeftLabel}</span>
                  <span className="text-lg font-bold tabular-nums">{props.reportLeftValue}</span>
                </div>
                <div className="flex flex-col items-center justify-center gap-1.5 pl-3 text-center">
                  <SquircleIcon icon={ReportRightIcon} tone="emerald" size="md" />
                  <span className="text-xs text-muted-foreground">{props.reportRightLabel}</span>
                  <span className="text-lg font-bold tabular-nums">{props.reportRightValue}</span>
                </div>
              </div>
              <div className="space-y-2 border-t pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{props.performanceLabel}</span>
                  <span className="font-semibold tabular-nums">{props.performanceValue}%</span>
                </div>
                <Progress value={props.performanceValue} className="h-2" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs lg:col-span-4">
          <CardContent className="flex h-full flex-col justify-between p-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <SquircleIcon icon={DetailIcon} tone="emerald" size="sm" />
                <span className="text-sm font-semibold">{props.detailTitle}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums">{props.detailValue}</span>
                {props.detailDelta && (
                  <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-500">
                    {props.detailDelta}
                  </Badge>
                )}
              </div>
              <div className="space-y-2 pt-1">
                {props.detailRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{row.label}</span>
                    <div className="flex items-center gap-2 font-medium tabular-nums">
                      <span>{row.value}</span>
                      {row.delta && <span className="text-emerald-500">{row.delta}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 h-28 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={props.detailTrendData}>
                  <defs>
                    <linearGradient id="admincnEmeraldFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={EMERALD} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={EMERALD} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="value" stroke={EMERALD} strokeWidth={2} fill="url(#admincnEmeraldFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
