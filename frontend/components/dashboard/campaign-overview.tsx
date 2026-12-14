"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  Users,
} from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ChartCard } from "@/components/dashboard/shared/chart-card";
import { DashboardStatCard } from "@/components/dashboard/shared/stat-card";
import type { DashboardSummaryDto } from "@/lib/backend-client";

const trendChartConfig = {
  submissions: {
    label: "Submissions",
    color: "var(--chart-1)",
  },
  approvals: {
    label: "Approvals",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const statusChartConfig = {
  count: {
    label: "Projects",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_GUIDE_REVIEW: "Guide Review",
  CHANGES_REQUESTED: "Changes Requested",
  HOD_REVIEW: "HOD Review",
  APPROVED: "Approved",
  LOCKED: "Locked",
  PUBLISHED: "Published",
  CLOSED: "Closed",
};

export function CampaignOverview({
  summary,
}: {
  summary: DashboardSummaryDto;
}) {
  const [chartView, setChartView] = useState<"combined" | "approvals">(
    "combined"
  );

  const statusData = summary.status_breakdown.map((item) => ({
    name: STATUS_LABELS[item.status] ?? item.status,
    count: item.count,
  }));

  const isExecutive =
    summary.role === "ADMIN" || summary.role === "PRINCIPAL";

  const kpis = [
    {
      label: "Active Groups",
      value: summary.total_groups,
      badge: `${summary.role === "STUDENT" ? "Your group" : "Tracked"}`,
      subtitle: isExecutive
        ? "Registered student project teams"
        : summary.role === "FACULTY"
          ? "Groups assigned to your mentorship"
          : "Active student group workspace",
      icon: Users,
    },
    {
      label: "Total Proposals",
      value: summary.total_projects,
      badge: `${summary.submitted_projects} submitted`,
      subtitle: "Idea submissions across visible groups",
      icon: FolderKanban,
    },
    {
      label: isExecutive ? "Pending User Approvals" : "Pending Reviews",
      value: summary.pending_approvals,
      badge: isExecutive ? "RBAC queue" : "Awaiting verdict",
      subtitle: isExecutive
        ? "Faculty & Principal access requests"
        : "Submitted or under-review proposals",
      icon: Clock,
    },
    {
      label: "Approval Rate",
      value: `${summary.approval_rate}%`,
      badge: `${summary.approved_projects} approved`,
      subtitle: "Share of submitted proposals approved",
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((item) => (
          <DashboardStatCard
            key={item.label}
            title={item.label}
            value={item.value}
            subtitle={item.subtitle}
            icon={item.icon}
            variant="primary"
            trend={{ value: item.badge, positive: true }}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ChartCard
          title="Proposal Submission & Approval Velocity"
          description="Campaign-style tracking of academic submissions against approvals"
          className="lg:col-span-7"
          action={
            <ToggleGroup
              type="single"
              value={chartView}
              onValueChange={(value) => {
                if (value) setChartView(value as "combined" | "approvals");
              }}
              variant="outline"
              size="sm"
            >
              <ToggleGroupItem value="combined">All Activity</ToggleGroupItem>
              <ToggleGroupItem value="approvals">Approvals</ToggleGroupItem>
            </ToggleGroup>
          }
        >
          <ChartContainer config={trendChartConfig} className="h-[260px] w-full">
            <AreaChart
              data={summary.trend}
              margin={{ left: 4, right: 12, top: 8 }}
            >
              <defs>
                <linearGradient id="fillSubmissions" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--color-submissions)"
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-submissions)"
                    stopOpacity={0.02}
                  />
                </linearGradient>
                <linearGradient id="fillApprovals" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--color-approvals)"
                    stopOpacity={0.45}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-approvals)"
                    stopOpacity={0.04}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="period"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
              <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
              {chartView === "combined" && (
                <Area
                  dataKey="submissions"
                  type="monotone"
                  fill="url(#fillSubmissions)"
                  stroke="var(--color-submissions)"
                  strokeWidth={2}
                />
              )}
              <Area
                dataKey="approvals"
                type="monotone"
                fill="url(#fillApprovals)"
                stroke="var(--color-approvals)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard
          title="Pipeline Status Distribution"
          description="Breakdown across drafts, submissions, reviews, approvals, locking, and publication"
          className="lg:col-span-5"
        >
          <ChartContainer config={statusChartConfig} className="h-[260px] w-full">
            <BarChart data={statusData} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={12}
              />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </ChartCard>
      </div>
    </div>
  );
}
