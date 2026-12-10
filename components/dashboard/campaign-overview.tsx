"use client";

import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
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
  UNDER_REVIEW: "Reviewing",
  APPROVED: "Approved",
  REVISION_REQUESTED: "Revisions",
};

export function CampaignOverview({ summary }: { summary: DashboardSummaryDto }) {
  const [chartView, setChartView] = useState<"combined" | "approvals">("combined");

  const statusData = summary.status_breakdown.map((item) => ({
    name: STATUS_LABELS[item.status] ?? item.status,
    count: item.count,
  }));

  const isExecutive = summary.role === "ADMIN" || summary.role === "PRINCIPAL";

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
          <Card
            key={item.label}
            className="bg-gradient-to-t from-primary/5 to-card shadow-xs transition-shadow hover:shadow-md"
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                {item.label}
              </CardDescription>
              <div className="rounded-md bg-primary/10 p-2 text-primary">
                <item.icon className="size-4" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold tabular-nums">{item.value}</span>
                <Badge variant="outline" className="text-xs font-medium">
                  <TrendingUp className="mr-1 size-3 text-primary" />
                  {item.badge}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{item.subtitle}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 shadow-xs">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base font-semibold">
                Proposal Submission & Approval Velocity
              </CardTitle>
              <CardDescription>
                Campaign-style tracking of academic submissions against approvals
              </CardDescription>
            </div>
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
          </CardHeader>
          <CardContent>
            <ChartContainer config={trendChartConfig} className="h-[260px] w-full">
              <AreaChart data={summary.trend} margin={{ left: 4, right: 12, top: 8 }}>
                <defs>
                  <linearGradient id="fillSubmissions" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-submissions)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--color-submissions)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="fillApprovals" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-approvals)" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="var(--color-approvals)" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="period" tickLine={false} axisLine={false} tickMargin={8} />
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
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Pipeline Status Distribution
            </CardTitle>
            <CardDescription>
              Breakdown across Draft, Submitted, Review, Approved, and Revisions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={statusChartConfig} className="h-[260px] w-full">
              <BarChart data={statusData} margin={{ left: 0, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} fontSize={12} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill="var(--color-count)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
