"use client";

import * as React from "react";
import { TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { GroupDto } from "@/lib/backend-client";

interface ProposalAnalyticsCardProps {
  group: GroupDto;
  taskProgress: number;
  completedTasks: number;
  totalTasks: number;
  workflowPct: number;
  borderless?: boolean;
}

const chartConfig = {
  readiness: {
    label: "Readiness %",
    color: "var(--chart-1)",
  },
  target: {
    label: "Target %",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

function MiniRing({
  percent,
  color,
}: {
  percent: number;
  color: string;
}) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const offset = c - (c * Math.max(0, Math.min(100, percent))) / 100;

  return (
    <div className="relative flex size-10 shrink-0 items-center justify-center">
      <svg className="size-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r={r}
          strokeWidth="3.5"
          fill="none"
          className="stroke-muted"
        />
        <circle
          cx="20"
          cy="20"
          r={r}
          strokeWidth="3.5"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ stroke: color }}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute text-[10px] font-semibold tabular-nums text-foreground">
        {percent}%
      </span>
    </div>
  );
}

export function ProposalAnalyticsCard({
  group,
  taskProgress,
  completedTasks,
  totalTasks,
  workflowPct,
  borderless = false,
}: ProposalAnalyticsCardProps) {
  const totalProposals = group.projects.length;
  const pdfCount = group.projects.filter((p) => Boolean(p.pdf_file_name)).length;
  const selectedCount = group.projects.filter((p) => p.is_selected).length;
  const pdfPct = totalProposals > 0 ? Math.round((pdfCount / totalProposals) * 100) : 0;
  const proposalPct = Math.min(100, Math.round((totalProposals / 3) * 100));
  const memberPct = Math.min(
    100,
    Math.round((group.members.length / Math.max(1, group.max_members)) * 100)
  );

  const readinessScore = Math.round(
    workflowPct * 0.45 + proposalPct * 0.25 + pdfPct * 0.15 + taskProgress * 0.15
  );

  const trendData = [
    { stage: "Team", readiness: memberPct, target: 60 },
    { stage: "Draft", readiness: Math.max(25, proposalPct), target: 65 },
    { stage: "PDF", readiness: Math.max(20, pdfPct), target: 75 },
    { stage: "Guide", readiness: workflowPct, target: 80 },
    { stage: "Tasks", readiness: Math.max(workflowPct, taskProgress), target: 90 },
    { stage: "HOD", readiness: readinessScore, target: 100 },
  ];

  const metrics = [
    {
      label: "Approval Workflow",
      sub: group.workflow_stage ?? "In Review",
      pct: workflowPct,
      pill: `${workflowPct}%`,
      color: "var(--chart-1)",
    },
    {
      label: "Proposals Submitted",
      sub: `${totalProposals} of 3 tracks`,
      pct: proposalPct,
      pill: `${totalProposals}/3`,
      color: "var(--chart-2)",
    },
    {
      label: "PDF Uploads",
      sub: `${pdfCount} attached`,
      pct: pdfPct,
      pill: `${pdfCount}/${totalProposals || 1}`,
      color: "var(--chart-3)",
    },
    {
      label: "Milestone Tasks",
      sub: `${completedTasks}/${totalTasks} completed`,
      pct: taskProgress,
      pill: `${selectedCount} selected`,
      color: "var(--chart-4)",
    },
  ];

  return (
    <Card
      className={
        borderless
          ? "flex h-full flex-col justify-between rounded-none border-0 bg-transparent py-0 shadow-none"
          : "flex h-full flex-col justify-between rounded-xl border border-border bg-card py-0 shadow-xs"
      }
    >
      <CardContent
        className={
          borderless
            ? "flex h-full flex-col justify-between gap-4 p-0"
            : "flex h-full flex-col justify-between gap-4 p-5"
        }
      >
        {/* Top shadcn/ui AreaChart */}
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Proposal Readiness Analytics
              </p>
              <p className="text-xs text-muted-foreground">
                Stage-by-stage completion vs target
              </p>
            </div>
            <Badge variant="secondary" className="gap-1 text-[11px] font-medium">
              <TrendingUp className="size-3 text-primary" />
              {readinessScore}%
            </Badge>
          </div>

          <ChartContainer config={chartConfig} className="h-[150px] w-full">
            <AreaChart data={trendData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="proposalReadinessFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.18} />
              <XAxis
                dataKey="stage"
                tickLine={false}
                axisLine={false}
                tickMargin={6}
                tick={{ fontSize: 10 }}
              />
              <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
              <Area
                type="monotone"
                dataKey="target"
                stroke="var(--chart-2)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fill="none"
                opacity={0.45}
              />
              <Area
                type="monotone"
                dataKey="readiness"
                stroke="var(--chart-1)"
                strokeWidth={2.25}
                fill="url(#proposalReadinessFill)"
                activeDot={{ r: 4 }}
              />
            </AreaChart>
          </ChartContainer>
        </div>

        {/* Bottom Circular Progress Rings */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-border/80 pt-3.5 sm:grid-cols-2 lg:grid-cols-1">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <MiniRing percent={m.pct} color={m.color} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {m.label}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {m.sub}
                  </p>
                </div>
              </div>
              <Badge
                variant="secondary"
                className="shrink-0 font-mono text-[10px] tabular-nums"
              >
                {m.pill}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
