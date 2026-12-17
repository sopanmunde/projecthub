"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  GraduationCap,
  History,
  Scale,
  Shield,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { AdmincnOverviewGrid } from "@/components/dashboard/shared/admincn-overview-grid";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { buildAdmincnOverviewProps } from "@/lib/admincn-metrics";
import { DashboardStatCard } from "@/components/dashboard/shared/stat-card";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import { ProjectsTable } from "@/components/dashboard/projects-table";
import {
  AcademicYearsBatchesPanel,
  AdminUsersDirectoryPanel,
  BulkImportPanel,
  DepartmentsSetupPanel,
  RubricsManagerPanel,
} from "@/components/dashboard/services/admin-ops-panels";
import { AnalyticsReportsPanel } from "@/components/dashboard/services/analytics-reports-panel";
import { AnnouncementsPanel } from "@/components/dashboard/services/announcements-panel";
import { AuditLogsPanel } from "@/components/dashboard/services/audit-logs-panel";
import { ErpImportWorkflowPanel } from "@/components/dashboard/services/erp-import-panel";
import { MarksVisibilityPanel } from "@/components/dashboard/services/marks-visibility-panel";
import {
  apiFetch,
  listAcademicYears,
  listBatches,
  listDepartments,
  workspaceApi,
  type AcademicYearDto,
  type AnnouncementDto,
  type AuditLogDto,
  type BatchDto,
  type DashboardSummaryDto,
  type DepartmentDto,
  type GroupDto,
  type ProjectDto,
  type RubricTemplateDto,
  type UserDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getStatusChartColor } from "@/lib/chart-tokens";
import type { UserRole } from "@/lib/rbac";
import { getMenuConfigForPath } from "@/lib/role-menus";

const ADMIN_CFG = getMenuConfigForPath("/dashboard/admin", "ADMIN");

const barConfig = {
  projects: { label: "Projects", color: "var(--chart-1)" },
} satisfies ChartConfig;
const lineConfig = {
  submissions: { label: "Submissions", color: "var(--chart-1)" },
  approvals: { label: "Approvals", color: "var(--chart-2)" },
} satisfies ChartConfig;

function AdminDashboardInner() {
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "dashboard";
  const { data: session } = useSession();

  const [overview, setOverview] = useState<WorkspaceOverviewDto | null>(null);
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [users, setUsers] = useState<UserDto[]>([]);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [years, setYears] = useState<AcademicYearDto[]>([]);
  const [batches, setBatches] = useState<BatchDto[]>([]);
  const [rubrics, setRubrics] = useState<RubricTemplateDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [groups, setGroups] = useState<GroupDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, sum, usr, depts, yrs, btchs, rbs, projs, anns, logs, grps] =
        await Promise.all([
          workspaceApi.overview(),
          apiFetch<DashboardSummaryDto>("/dashboard/summary"),
          apiFetch<UserDto[]>("/admin/users?limit=200"),
          listDepartments(),
          listAcademicYears(),
          listBatches(),
          workspaceApi.listRubrics(),
          apiFetch<ProjectDto[]>("/projects?limit=200"),
          workspaceApi
            .listAnnouncements()
            .catch(() => [] as AnnouncementDto[]),
          apiFetch<AuditLogDto[]>("/admin/audit-logs?limit=100"),
          apiFetch<GroupDto[]>("/groups?limit=200").catch(
            () => [] as GroupDto[]
          ),
        ]);
      setOverview(ov);
      setSummary(sum);
      setUsers(usr);
      setDepartments(depts);
      setYears(yrs);
      setBatches(btchs);
      setRubrics(rbs);
      setProjects(projs);
      setAnnouncements(anns);
      setAuditLogs(logs);
      setGroups(grps);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load Admin workspace."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const canMutate = session?.user?.roles?.includes("ADMIN") ?? true;
  const sessionRoles: UserRole[] = session?.user?.roles?.length
    ? session.user.roles
    : ["ADMIN"];

  const studentsCount =
    overview?.user_role_counts?.["STUDENT"] ??
    users.filter((u) => u.roles.includes("STUDENT")).length;
  const facultyCount =
    overview?.user_role_counts?.["FACULTY"] ??
    users.filter((u) => u.roles.includes("FACULTY")).length;
  const pendingApprovals =
    summary?.pending_approvals ?? overview?.groups_to_approve_count ?? 0;

  const deptChartData = useMemo(() => {
    const fromOverview = (overview?.departments_summary ?? []).map((d) => ({
      department: d.code || d.name,
      projects: d.total_projects ?? 0,
    }));
    if (fromOverview.length > 0) return fromOverview;
    return departments.map((d) => ({
      department: d.code || d.name,
      projects: 0,
    }));
  }, [overview, departments]);

  const statusChartData = useMemo(() => {
    const counts = overview?.projects_by_status ?? {};
    const entries = Object.entries(counts);
    if (entries.length > 0) {
      return entries.map(([status, count]) => ({
        status,
        name: status.replace(/_/g, " "),
        value: count,
        fill: getStatusChartColor(status),
      }));
    }
    const m: Record<string, number> = {};
    for (const p of projects) m[p.status] = (m[p.status] ?? 0) + 1;
    return Object.entries(m).map(([status, value]) => ({
      status,
      name: status.replace(/_/g, " "),
      value,
      fill: getStatusChartColor(status),
    }));
  }, [overview, projects]);

  const trendData = useMemo(() => {
    const t = summary?.trend ?? [];
    if (t.length > 0) return t;
    return [
      { period: "Week 1", submissions: 0, approvals: 0 },
      { period: "Week 2", submissions: 0, approvals: 0 },
      { period: "Week 3", submissions: 0, approvals: 0 },
      { period: "Current", submissions: 0, approvals: 0 },
    ];
  }, [summary]);

  const pendingUsers = useMemo(
    () => users.filter((u) => u.status === "PENDING"),
    [users]
  );
  const pendingGroups = useMemo(
    () => groups.filter((g) => g.status === "PENDING"),
    [groups]
  );

  const pendingUserColumns: ColumnDef<UserDto>[] = [
    {
      accessorKey: "full_name",
      header: "Name",
      cell: ({ row }) => (
        <span className="font-medium text-xs">{row.original.full_name}</span>
      ),
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.email}
        </span>
      ),
    },
    {
      accessorKey: "primary_role",
      header: "Role",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs">
          {row.original.primary_role ?? row.original.roles[0]}
        </Badge>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
  ];

  const pendingGroupColumns: ColumnDef<GroupDto>[] = [
    {
      accessorKey: "name",
      header: "Group",
      cell: ({ row }) => (
        <span className="font-medium text-xs">{row.original.name}</span>
      ),
    },
    {
      id: "members",
      header: "Members",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {row.original.members.length}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
  ];

  if (loading && !overview) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="Could not load Admin Dashboard"
        description={error}
        onRetry={() => loadData()}
      />
    );
  }

  return (
    <RolePageShell
      config={ADMIN_CFG}
      activeView={activeView}
      refreshing={refreshing}
      onRefresh={() => loadData(true)}
    >
      {activeView === "dashboard" && (
        <div className="space-y-4">
          {overview && (
            <AdmincnOverviewGrid
              {...buildAdmincnOverviewProps({
                roleLabel: "Admin",
                overview,
                groups,
                projects,
              })}
            />
          )}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <DashboardStatCard
              title="Total Students"
              value={studentsCount}
              icon={GraduationCap}
              tone="blue"
              subtitle="registered students"
            />
            <DashboardStatCard
              title="Total Faculty"
              value={facultyCount}
              icon={Users}
              tone="emerald"
              subtitle="faculty & mentors"
            />
            <DashboardStatCard
              title="Departments"
              value={overview?.total_departments ?? departments.length}
              icon={Building2}
              tone="violet"
              subtitle="active departments"
            />
            <DashboardStatCard
              title="Total Projects"
              value={overview?.total_projects ?? projects.length}
              icon={FolderKanban}
              tone="amber"
              subtitle="all statuses"
            />
            <DashboardStatCard
              title="Pending Approvals"
              value={pendingApprovals}
              icon={Clock}
              tone="rose"
              subtitle="need attention"
            />
            <DashboardStatCard
              title="Academic Year"
              value={overview?.active_academic_year ?? "Not set"}
              icon={CalendarClock}
              tone="blue"
              subtitle="current active year"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">
                  Projects by Department
                </CardTitle>
                <CardDescription>
                  Project allocation across departments
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={barConfig} className="h-[280px] w-full">
                  <BarChart
                    data={deptChartData}
                    margin={{ left: 8, right: 8 }}
                  >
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
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="projects"
                      fill="var(--color-projects)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="xl:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">
                  Project Status Distribution
                </CardTitle>
                <CardDescription>Current lifecycle breakdown</CardDescription>
              </CardHeader>
              <CardContent>
                {statusChartData.length === 0 ? (
                  <EmptyState title="No project data yet" compact />
                ) : (
                  <ChartContainer
                    config={{ value: { label: "Projects" } }}
                    className="h-[240px] w-full"
                  >
                    <PieChart>
                      <ChartTooltip
                        content={<ChartTooltipContent nameKey="name" />}
                      />
                      <Pie
                        data={statusChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        {statusChartData.map((entry) => (
                          <Cell key={entry.status} fill={entry.fill} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {statusChartData.map((s) => (
                    <div
                      key={s.status}
                      className="flex items-center gap-1.5 text-xs text-muted-foreground"
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: s.fill }}
                      />
                      {s.name} ({s.value})
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">
                  Submissions Over Time
                </CardTitle>
                <CardDescription>
                  Submissions vs approvals trend
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={lineConfig}
                  className="h-[260px] w-full"
                >
                  <LineChart data={trendData} margin={{ left: 8, right: 8 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="period" tickLine={false} axisLine={false} />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line
                      type="monotone"
                      dataKey="submissions"
                      stroke="var(--color-submissions)"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="approvals"
                      stroke="var(--color-approvals)"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <WireframeCard
              title="Recent audit log"
              subtitle="Latest role changes, approvals and actions"
              className="lg:col-span-5"
              action={
                <Button
                  size="sm"
                  variant="link"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/admin?view=audit">View all</Link>
                </Button>
              }
            >
              {auditLogs.length === 0 ? (
                <EmptyState
                  title="No audit events yet"
                  icon={History}
                  compact
                />
              ) : (
                <ItemGroup className="rounded-xl border divide-y">
                  {auditLogs.slice(0, 6).map((log) => {
                    const up = log.action.toUpperCase();
                    const pillClass =
                      up.includes("DELETE") || up.includes("REJECT")
                        ? "bg-rose-500/15 text-rose-500 border-rose-500/20"
                        : up.includes("APPROVED") || up.includes("PUBLISH")
                          ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/20"
                          : up.includes("RUBRIC") || up.includes("SETTING")
                            ? "bg-amber-500/15 text-amber-500 border-amber-500/20"
                            : "bg-blue-500/15 text-blue-500 border-blue-500/20";
                    return (
                      <Item key={log.id} size="sm" className="px-3 py-2.5">
                        <ItemContent>
                          <ItemTitle className="flex items-center gap-2 text-xs">
                            <Badge
                              variant="outline"
                              className={`font-mono text-[11px] ${pillClass}`}
                            >
                              {log.action}
                            </Badge>
                            <span className="truncate font-normal text-muted-foreground">
                              {log.details ?? log.target_type}
                            </span>
                          </ItemTitle>
                        </ItemContent>
                        <ItemActions className="text-[11px] text-muted-foreground whitespace-nowrap">
                          {new Date(log.created_at).toLocaleTimeString()}
                        </ItemActions>
                      </Item>
                    );
                  })}
                </ItemGroup>
              )}
            </WireframeCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              asChild
            >
              <Link href="/dashboard/admin?view=users">
                <div className="text-left">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Shield className="size-4 text-primary" />
                    Users &amp; Roles
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Manage accounts, roles, access
                  </p>
                </div>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              asChild
            >
              <Link href="/dashboard/admin?view=departments">
                <div className="text-left">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Building2 className="size-4 text-primary" />
                    Departments
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Departments and HOD assignments
                  </p>
                </div>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              asChild
            >
              <Link href="/dashboard/admin?view=rubrics">
                <div className="text-left">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Scale className="size-4 text-primary" />
                    Rubric Templates
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {rubrics.length} template(s) configured
                  </p>
                </div>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      )}

      {activeView === "users" && (
        <WireframeCard
          title="Users and Roles"
          subtitle="Manage system users, assign roles and control access"
          metric={users.length}
          highlighted
        >
          <AdminUsersDirectoryPanel
            users={users}
            departments={departments}
            canMutate={canMutate}
            onRefresh={() => loadData(true)}
          />
        </WireframeCard>
      )}

      {activeView === "departments" && overview && (
        <DepartmentsSetupPanel
          departments={departments}
          deptSummary={overview.departments_summary}
          canCreate={canMutate}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "academic-years" && (
        <AcademicYearsBatchesPanel
          years={years}
          batches={batches}
          departments={departments}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "projects" && (
        <WireframeCard
          title="Projects"
          subtitle="All projects across departments (review and monitor)"
          metric={projects.length}
        >
          <ProjectsTable
            projects={projects}
            roles={sessionRoles}
            onRefresh={() => loadData(true)}
          />
        </WireframeCard>
      )}

      {activeView === "approvals" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <DashboardStatCard
              title="Pending Account Approvals"
              value={pendingUsers.length}
              icon={Clock}
              subtitle="users awaiting activation"
            />
            <DashboardStatCard
              title="Groups Awaiting Approval"
              value={pendingGroups.length}
              icon={Users}
              subtitle="student groups pending HOD/Admin action"
            />
            <DashboardStatCard
              title="Projects In Review"
              value={
                projects.filter((p) =>
                  ["SUBMITTED", "UNDER_GUIDE_REVIEW", "HOD_REVIEW"].includes(
                    p.status
                  )
                ).length
              }
              icon={FolderKanban}
              subtitle="submitted / guide / HOD review"
            />
          </div>

          <WireframeCard
            title="Pending User Accounts"
            subtitle="Approve or disable users from the Users and Roles view"
            metric={pendingUsers.length}
            highlighted
            action={
              <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
                <Link href="/dashboard/admin?view=users">Manage Users</Link>
              </Button>
            }
          >
            <DataTable
              columns={pendingUserColumns}
              data={pendingUsers}
              pageSize={10}
              emptyState={
                <EmptyState title="No pending user approvals" compact />
              }
            />
          </WireframeCard>

          <WireframeCard
            title="Pending Group Approvals"
            subtitle="Student teams awaiting activation"
            metric={pendingGroups.length}
          >
            <DataTable
              columns={pendingGroupColumns}
              data={pendingGroups}
              pageSize={10}
              emptyState={
                <EmptyState title="No pending group approvals" compact />
              }
            />
          </WireframeCard>
        </div>
      )}

      {activeView === "bulk-import" && (
        <div className="space-y-6">
          <ErpImportWorkflowPanel
            academicYears={years}
            onImported={() => loadData(true)}
          />
          <WireframeCard
            title="Legacy Quick CSV Import"
            subtitle="Fast single-step CSV upload for simple batches"
          >
            <BulkImportPanel onRefresh={() => loadData(true)} />
          </WireframeCard>
        </div>
      )}

      {activeView === "rubrics" && (
        <RubricsManagerPanel
          rubrics={rubrics}
          departments={departments}
          canManage={canMutate}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "reports" && (
        <AnalyticsReportsPanel
          analytics={null}
          projects={projects}
          departments={departments}
        />
      )}

      {activeView === "announcements" && (
        <AnnouncementsPanel
          announcements={announcements}
          departments={departments}
          canPost={canMutate}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "audit" && <AuditLogsPanel logs={auditLogs} />}

      {activeView === "settings" && (
        <div className="space-y-6">
          <MarksVisibilityPanel mode="ADMIN" />
          <WireframeCard
            title="Settings"
            subtitle="System configuration (admin)"
            highlighted
          >
          <ItemGroup className="rounded-lg border">
            <Item>
              <ItemMedia variant="icon">
                <CheckCircle2 className="text-emerald-500" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Platform</ItemTitle>
                <ItemDescription>
                  Prakalp RBAC Academic Project Management. Auth: NextAuth
                  v5. Backend: FastAPI + PostgreSQL.
                </ItemDescription>
              </ItemContent>
            </Item>
            <ItemSeparator />
            <Item>
              <ItemMedia variant="icon">
                <CalendarClock />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Active Academic Year</ItemTitle>
                <ItemDescription>
                  {overview?.active_academic_year ?? "Not configured"} — manage
                  in Academic Years.
                </ItemDescription>
              </ItemContent>
            </Item>
            <ItemSeparator />
            <Item>
              <ItemMedia variant="icon">
                <Shield />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Roles &amp; Permissions</ItemTitle>
                <ItemDescription>
                  Role-based access is enforced by backend RBAC
                  (Admin/Principal/HOD/Coordinator/Faculty/Student).
                </ItemDescription>
              </ItemContent>
            </Item>
            <ItemSeparator />
            <Item>
              <ItemMedia variant="icon">
                <FolderKanban />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Data Operations</ItemTitle>
                <ItemDescription>
                  Use Bulk Import for CSV onboarding and Audit Log for
                  traceability. Backups managed via DB ops.
                </ItemDescription>
              </ItemContent>
            </Item>
          </ItemGroup>
        </WireframeCard>
        </div>
      )}
    </RolePageShell>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <AdminDashboardInner />
    </Suspense>
  );
}
