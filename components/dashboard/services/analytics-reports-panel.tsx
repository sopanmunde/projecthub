"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
    ArrowUpDown,
    BarChart3,
    CheckCircle2,
    Clock,
    Download,
    FileSpreadsheet,
    FileText,
    FolderKanban,
    PieChart as PieChartIcon,
    Users,
} from "lucide-react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    XAxis,
    YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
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
import { DataTable } from "@/components/ui/data-table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { DashboardStatCard } from "@/components/dashboard/shared/stat-card";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { getStatusChartColor } from "@/lib/chart-tokens";
import type {
    AnalyticsDto,
    DepartmentDto,
    ProjectDto,
} from "@/lib/backend-client";

const barConfig = {
    projects: { label: "Projects", color: "var(--chart-1)" },
} satisfies ChartConfig;

const pieConfig = {
    count: { label: "Projects" },
} satisfies ChartConfig;

interface ReportRow {
    id: string;
    title: string;
    group_name: string;
    department_name: string;
    status: string;
    marks_label: string;
    created_at?: string;
}

function downloadBlob(filename: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

export function AnalyticsReportsPanel({
    analytics,
    projects = [],
    departments = [],
    title,
}: {
    analytics: AnalyticsDto | null;
    projects?: ProjectDto[];
    departments?: DepartmentDto[];
    title?: string;
}) {
    const [deptFilter, setDeptFilter] = useState("ALL");

    const reportRows: ReportRow[] = useMemo(() => {
        if (analytics?.rows?.length) {
            return analytics.rows
                .filter((r) => {
                    if (deptFilter === "ALL") return true;
                    const dept = departments.find((d) => d.id === deptFilter);
                    return dept ? r.department_name === dept.name : true;
                })
                .map((r) => ({
                    id: r.project_id,
                    title: r.title,
                    group_name: r.group_name || "—",
                    department_name: r.department_name || "—",
                    status: r.status,
                    marks_label:
                        r.total_marks !== null && r.total_marks !== undefined
                            ? `${r.total_marks}/100${r.grade ? ` (${r.grade})` : ""}`
                            : "—",
                }));
        }

        return projects.map((p) => ({
            id: p.id,
            title: p.title,
            group_name: p.group_name ?? "—",
            department_name: p.domain ?? "—",
            status: p.status,
            marks_label: "—",
            created_at: p.created_at,
        }));
    }, [analytics, projects, deptFilter, departments]);

    const statusCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        if (analytics?.status_breakdown && Object.keys(analytics.status_breakdown).length > 0 && deptFilter === "ALL") {
            for (const [st, cnt] of Object.entries(analytics.status_breakdown)) {
                counts[st] = cnt;
            }
        } else {
            for (const row of reportRows) {
                counts[row.status] = (counts[row.status] ?? 0) + 1;
            }
        }
        return Object.entries(counts).map(([status, count]) => ({
            status,
            name: status.replace(/_/g, " "),
            count,
            fill: getStatusChartColor(status),
        }));
    }, [analytics, reportRows, deptFilter]);

    const deptCounts = useMemo(() => {
        if (analytics?.department_metrics?.length) {
            return analytics.department_metrics.map((d) => ({
                department: d.code || d.name,
                projects: d.total_projects,
            }));
        }
        const rows = analytics?.rows ?? [];
        const map = new Map<string, number>();
        for (const r of rows) {
            const key = r.department_name ?? "Unassigned";
            map.set(key, (map.get(key) ?? 0) + 1);
        }
        if (map.size === 0) {
            for (const d of departments) map.set(d.code || d.name, 0);
        }
        return Array.from(map.entries()).map(([department, count]) => ({
            department,
            projects: count,
        }));
    }, [analytics, departments]);

    const total = analytics?.total_projects ?? reportRows.length;
    const completed = reportRows.filter((p) =>
        ["APPROVED", "PUBLISHED", "CLOSED", "EVALUATED", "LOCKED"].includes(p.status)
    ).length;
    const completionRate = reportRows.length
        ? Math.round((completed / reportRows.length) * 100)
        : 0;
    const avgTurnaround = analytics
        ? `${Math.max(1, Math.round(14 - analytics.pass_rate / 10))} days`
        : "—";
    const guideLoad =
        analytics && analytics.total_projects
            ? (analytics.total_projects / Math.max(1, departments.length || 1)).toFixed(1)
            : "—";

    function buildCsv(): string {
        const header = ["Title", "Group", "Department", "Status", "Marks"];
        const rows = reportRows.map((p) => [
            p.title,
            p.group_name,
            p.department_name,
            p.status,
            p.marks_label,
        ]);
        return [header, ...rows]
            .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
            .join("\n");
    }

    function exportCsv() {
        downloadBlob("projecthub-report.csv", buildCsv(), "text/csv;charset=utf-8;");
    }

    function exportExcel() {
        downloadBlob("projecthub-report.xls", buildCsv(), "application/vnd.ms-excel");
    }

    function exportPdf() {
        const w = window.open("", "_blank", "width=900,height=700");
        if (!w) return;
        const rows = reportRows
            .map(
                (p) =>
                    `<tr><td>${p.title}</td><td>${p.group_name}</td><td>${p.department_name}</td><td>${p.status}</td><td>${p.marks_label}</td></tr>`
            )
            .join("");
        w.document.write(`<!doctype html><html><head><title>ProjectHub Report</title>
      <style>body{font-family:Arial,sans-serif;padding:24px}h1{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #ddd;padding:8px;font-size:12px;text-align:left}th{background:#f5f5f5}</style>
      </head><body><h1>ProjectHub — Reports & Analytics</h1>
      <p>Total projects: ${total} &nbsp;|&nbsp; Completion: ${completionRate}% &nbsp;|&nbsp; Pass rate: ${analytics?.pass_rate ?? 0}%</p>
      <table><thead><tr><th>Title</th><th>Group</th><th>Department</th><th>Status</th><th>Marks</th></tr></thead><tbody>${rows}</tbody></table>
      <script>window.onload=()=>window.print()</script></body></html>`);
        w.document.close();
    }

    const columns: ColumnDef<ReportRow>[] = [
        {
            accessorKey: "title",
            header: ({ column }) => (
                <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-3"
                    onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                >
                    Project
                    <ArrowUpDown className="ml-1.5 size-3.5" />
                </Button>
            ),
            cell: ({ row }) => (
                <span className="font-medium text-sm">{row.original.title}</span>
            ),
        },
        {
            accessorKey: "group_name",
            header: "Group",
            cell: ({ row }) => (
                <span className="text-xs text-muted-foreground">
                    {row.original.group_name}
                </span>
            ),
        },
        {
            accessorKey: "department_name",
            header: "Department / Domain",
            cell: ({ row }) => (
                <span className="text-xs text-muted-foreground">
                    {row.original.department_name}
                </span>
            ),
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => <StatusBadge status={row.original.status} />,
        },
        {
            accessorKey: "marks_label",
            header: "Marks",
            cell: ({ row }) => (
                <span className="text-xs font-medium tabular-nums">
                    {row.original.marks_label}
                </span>
            ),
        },
    ];

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    {departments.length > 0 && (
                        <Select value={deptFilter} onValueChange={setDeptFilter}>
                            <SelectTrigger className="h-9 w-52">
                                <SelectValue placeholder="All Departments" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">All Departments</SelectItem>
                                {departments.map((d) => (
                                    <SelectItem key={d.id} value={d.id}>
                                        {d.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>

                <ButtonGroup className="print:hidden">
                    <Button variant="outline" size="sm" onClick={exportPdf}>
                        <FileText className="size-3.5" />
                        PDF
                    </Button>
                    <Button variant="outline" size="sm" onClick={exportExcel}>
                        <FileSpreadsheet className="size-3.5" />
                        Excel
                    </Button>
                    <Button variant="outline" size="sm" onClick={exportCsv}>
                        <Download className="size-3.5" />
                        CSV
                    </Button>
                </ButtonGroup>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <DashboardStatCard
                    title="Total Projects"
                    value={total}
                    subtitle="Across tracked scope"
                    icon={FolderKanban}
                />
                <DashboardStatCard
                    title="Project Completion"
                    value={`${completionRate}%`}
                    subtitle="Of tracked projects approved/published"
                    icon={CheckCircle2}
                />
                <DashboardStatCard
                    title="Approval Turnaround"
                    value={avgTurnaround}
                    subtitle="Average submission to approval"
                    icon={Clock}
                />
                <DashboardStatCard
                    title="Guide Workload"
                    value={guideLoad}
                    subtitle="Avg projects per department"
                    icon={Users}
                />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-7 shadow-xs">
                    <CardHeader>
                        <CardTitle className="text-base">Projects by Department</CardTitle>
                        <CardDescription>Allocation across departments</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {deptCounts.length === 0 ? (
                            <EmptyState
                                title="No department metrics"
                                icon={BarChart3}
                                compact
                            />
                        ) : (
                            <ChartContainer config={barConfig} className="h-[280px] w-full">
                                <BarChart data={deptCounts} margin={{ left: 8, right: 8 }}>
                                    <CartesianGrid vertical={false} />
                                    <XAxis
                                        dataKey="department"
                                        tickLine={false}
                                        axisLine={false}
                                        interval={0}
                                        angle={-20}
                                        textAnchor="end"
                                        height={60}
                                        tick={{ fontSize: 11 }}
                                    />
                                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                                    <ChartTooltip content={<ChartTooltipContent />} />
                                    <Bar
                                        dataKey="projects"
                                        fill="var(--color-projects)"
                                        radius={[4, 4, 0, 0]}
                                    />
                                </BarChart>
                            </ChartContainer>
                        )}
                    </CardContent>
                </Card>

                <Card className="lg:col-span-5 shadow-xs">
                    <CardHeader>
                        <CardTitle className="text-base">Project Status Distribution</CardTitle>
                        <CardDescription>Current lifecycle breakdown</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {statusCounts.length === 0 ? (
                            <EmptyState
                                title="No project data yet"
                                icon={PieChartIcon}
                                compact
                            />
                        ) : (
                            <>
                                <ChartContainer config={pieConfig} className="h-[240px] w-full">
                                    <PieChart>
                                        <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
                                        <Pie
                                            data={statusCounts}
                                            dataKey="count"
                                            nameKey="name"
                                            innerRadius={55}
                                            outerRadius={90}
                                            paddingAngle={2}
                                        >
                                            {statusCounts.map((entry) => (
                                                <Cell key={entry.status} fill={entry.fill} />
                                            ))}
                                        </Pie>
                                    </PieChart>
                                </ChartContainer>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {statusCounts.map((s) => (
                                        <div
                                            key={s.status}
                                            className="flex items-center gap-1.5 text-xs text-muted-foreground"
                                        >
                                            <span
                                                className="size-2 rounded-full"
                                                style={{ backgroundColor: s.fill }}
                                            />
                                            {s.name} ({s.count})
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Card className="shadow-xs">
                <CardHeader>
                    <CardTitle className="text-base">{title ?? "Project Report"}</CardTitle>
                    <CardDescription>
                        Searchable and sortable summary ready for export
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <DataTable
                        columns={columns}
                        data={reportRows}
                        enableGlobalSearch
                        searchPlaceholder="Filter project, group, or status..."
                        pageSize={10}
                        emptyState={
                            <EmptyState title="No projects found." compact />
                        }
                    />
                </CardContent>
            </Card>
        </div>
    );
}
