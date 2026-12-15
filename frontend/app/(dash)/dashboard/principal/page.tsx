"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Megaphone,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { AdmincnOverviewGrid } from "@/components/dashboard/shared/admincn-overview-grid";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { buildAdmincnOverviewProps } from "@/lib/admincn-metrics";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import { ProjectsTable } from "@/components/dashboard/projects-table";
import { AnalyticsReportsPanel } from "@/components/dashboard/services/analytics-reports-panel";
import { AnnouncementsPanel } from "@/components/dashboard/services/announcements-panel";
import { AuditLogsPanel } from "@/components/dashboard/services/audit-logs-panel";
import { DepartmentsSetupPanel } from "@/components/dashboard/services/admin-ops-panels";
import { MarksPipelinePanel } from "@/components/dashboard/services/academic-workflow-panels";
import { PrincipalQueriesPanel } from "@/components/dashboard/services/principal-queries-panel";
import {
  apiFetch,
  listDepartments,
  workspaceApi,
  type AnalyticsDto,
  type AnnouncementDto,
  type AuditLogDto,
  type DepartmentDto,
  type GroupDto,
  type ProjectDto,
  type ProjectMarksDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getMenuConfigForPath } from "@/lib/role-menus";

const PRINCIPAL_CFG = getMenuConfigForPath("/dashboard/principal", "PRINCIPAL");

function PrincipalDashboardInner() {
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "dashboard";
  const { data: session } = useSession();

  const [overview, setOverview] = useState<WorkspaceOverviewDto | null>(null);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [groups, setGroups] = useState<GroupDto[]>([]);
  const [marks, setMarks] = useState<ProjectMarksDto[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsDto | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [postingNotice, setPostingNotice] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, depts, projs, grps, mrks, anl, anns, logs] = await Promise.all([
        workspaceApi.overview(),
        listDepartments(),
        apiFetch<ProjectDto[]>("/projects?limit=100"),
        apiFetch<GroupDto[]>("/groups?limit=100"),
        workspaceApi.listMarks(),
        workspaceApi.analytics(),
        workspaceApi.listAnnouncements(),
        apiFetch<AuditLogDto[]>("/admin/audit-logs?limit=50"),
      ]);
      setOverview(ov);
      setDepartments(depts);
      setProjects(projs);
      setGroups(grps);
      setMarks(mrks);
      setAnalytics(anl);
      setAnnouncements(anns);
      setAuditLogs(logs);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Principal workspace."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadData();
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadData]);

  async function handlePublish(projectId: string) {
    setPublishingId(projectId);
    try {
      await workspaceApi.publishMarks(projectId);
      toast.success("Result approved and published. Students notified.");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to publish result."
      );
    } finally {
      setPublishingId(null);
    }
  }

  async function handleQuickNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    setPostingNotice(true);
    try {
      await workspaceApi.createAnnouncement({
        title: noticeTitle.trim(),
        body: noticeBody.trim(),
        scope: "COLLEGE",
      });
      toast.success("College-wide announcement posted.");
      setNoticeTitle("");
      setNoticeBody("");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to post notice."
      );
    } finally {
      setPostingNotice(false);
    }
  }

  function exportCsv() {
    if (!analytics) return;
    const headers = [
      "Title",
      "Group",
      "Department",
      "Status",
      "Marks",
      "Grade",
    ];
    const lines = [
      headers.join(","),
      ...analytics.rows.map((r) =>
        [
          `"${(r.title ?? "").replace(/"/g, '""')}"`,
          `"${(r.group_name ?? "").replace(/"/g, '""')}"`,
          `"${(r.department_name ?? "").replace(/"/g, '""')}"`,
          r.status,
          r.total_marks ?? "",
          r.grade ?? "",
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "college-project-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !overview) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="Could not load Principal Dashboard"
        description={error}
        onRetry={() => loadData()}
      />
    );
  }

  const roles = session?.user?.roles ?? ["PRINCIPAL"];
  const lockedAwaiting = marks.filter(
    (m) => m.locked_by_hod && !m.published_at
  );
  const selectedDept =
    overview?.departments_summary.find((d) => d.id === selectedDeptId) ??
    null;
  const selectedDeptGroups = selectedDept
    ? groups.filter((g) => g.department_id === selectedDept.id)
    : [];

  return (
    <RolePageShell
      config={PRINCIPAL_CFG}
      activeView={activeView}
      refreshing={refreshing}
      onRefresh={() => loadData(true)}
    >
      {activeView === "dashboard" && overview && (
        <div className="space-y-4">
          <AdmincnOverviewGrid
            {...buildAdmincnOverviewProps({
              roleLabel: "Principal",
              overview,
              groups,
              projects,
              marks,
              analytics,
            })}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <WireframeCard
              title="All projects"
              subtitle="count by status"
              metric={overview.total_projects}
            >
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(overview.projects_by_status).map(
                  ([st, cnt]) => (
                    <Badge key={st} variant="secondary" className="text-xs">
                      {st}: {cnt}
                    </Badge>
                  )
                )}
              </div>
            </WireframeCard>

            <WireframeCard
              title="Departments"
              subtitle="progress at a glance"
              metric={overview.total_departments}
            >
              <div className="space-y-1 text-xs text-muted-foreground">
                {overview.departments_summary.slice(0, 3).map((d) => (
                  <div key={d.id} className="flex justify-between">
                    <span>{d.code}</span>
                    <span>
                      {d.total_projects} projects · {d.published_results}{" "}
                      published
                    </span>
                  </div>
                ))}
              </div>
            </WireframeCard>

            <WireframeCard
              title="Results awaiting you"
              subtitle="locked by HODs, not published"
              metric={overview.results_awaiting_publish}
              highlighted
              action={
                <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
                  <Link href="/dashboard/principal?view=results">Review</Link>
                </Button>
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Department comparison"
              subtitle="Projects per department by stage · Open a department to see its groups"
              className="lg:col-span-7"
            >
              {overview.departments_summary.length === 0 ? (
                <EmptyState title="No departments configured" compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {overview.departments_summary.map((dept, idx) => (
                    <React.Fragment key={dept.id}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle>
                            <span>{dept.name}</span>
                            <Badge variant="outline" className="text-xs">
                              {dept.code}
                            </Badge>
                          </ItemTitle>
                          <div className="flex flex-wrap gap-1.5 pt-1 text-xs text-muted-foreground">
                            {Object.entries(dept.projects_by_stage).map(
                              ([st, cnt]) => (
                                <span
                                  key={st}
                                  className="rounded bg-muted px-1.5 py-0.5"
                                >
                                  {st}: {cnt}
                                </span>
                              )
                            )}
                            {dept.overdue_milestones > 0 && (
                              <Badge variant="destructive" className="text-xs">
                                {dept.overdue_milestones} overdue milestones
                              </Badge>
                            )}
                          </div>
                        </ItemContent>
                        <ItemActions>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => setSelectedDeptId(dept.id)}
                          >
                            <FolderOpen className="mr-1.5 size-3.5" /> Open
                            groups ({dept.total_groups})
                          </Button>
                        </ItemActions>
                      </Item>
                      {idx < overview.departments_summary.length - 1 && (
                        <ItemSeparator />
                      )}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>

            <WireframeCard
              title="Publish results"
              subtitle="List of locked marks · Review, approve, publish · Students are notified"
              highlighted
              className="lg:col-span-5"
            >
              {lockedAwaiting.length === 0 ? (
                <EmptyState
                  title="No locked results pending publication"
                  icon={CheckCircle2}
                  compact
                />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {lockedAwaiting.map((item, idx) => (
                    <React.Fragment key={item.project_id}>
                      <Item size="sm" className="flex-col items-stretch gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium">
                              {item.project_title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.group_name} ·{" "}
                              {item.department_name ?? "Department"}
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className="text-xs font-semibold tabular-nums"
                          >
                            {item.total_marks ?? 0}/100 ({item.grade ?? "—"})
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          className="h-7 w-full bg-blue-600 text-xs text-white hover:bg-blue-700"
                          disabled={publishingId === item.project_id}
                          onClick={() => handlePublish(item.project_id)}
                        >
                          {publishingId === item.project_id ? (
                            <Spinner className="mr-1.5 size-3.5" />
                          ) : (
                            <CheckCircle2 className="mr-1.5 size-3.5" />
                          )}
                          Approve &amp; Publish (Notify Students)
                        </Button>
                      </Item>
                      {idx < lockedAwaiting.length - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Analytics and reports"
              subtitle="Pass rate, average marks, trends · Export as PDF or spreadsheet"
              className="lg:col-span-7"
              action={
                <ButtonGroup className="print:hidden">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={exportCsv}
                  >
                    <Download className="mr-1 size-3.5" /> CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => window.print()}
                  >
                    <FileText className="mr-1 size-3.5" /> PDF
                  </Button>
                </ButtonGroup>
              }
            >
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border p-2.5">
                  <div className="text-xl font-bold tabular-nums">
                    {analytics?.pass_rate ?? 0}%
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Pass rate
                  </div>
                </div>
                <div className="rounded-lg border p-2.5">
                  <div className="text-xl font-bold tabular-nums">
                    {analytics?.average_marks ?? 0}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Avg marks
                  </div>
                </div>
                <div className="rounded-lg border p-2.5">
                  <div className="text-xl font-bold tabular-nums">
                    {analytics?.published_count ?? 0}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Published
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  variant="link"
                  size="sm"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/principal?view=analytics">
                    Open detailed report -&gt;
                  </Link>
                </Button>
              </div>
            </WireframeCard>

            <WireframeCard
              title="Announcements"
              subtitle="Write a college-wide notice, see past ones"
              className="lg:col-span-5"
            >
              <form onSubmit={handleQuickNotice}>
                <FieldGroup className="gap-2">
                  <Input
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    placeholder="Notice headline..."
                    className="h-8 text-xs"
                    required
                  />
                  <div className="flex gap-2">
                    <Textarea
                      rows={2}
                      value={noticeBody}
                      onChange={(e) => setNoticeBody(e.target.value)}
                      placeholder="Write college-wide notice..."
                      className="min-h-[54px] text-xs"
                      required
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className="h-auto px-3"
                      disabled={postingNotice}
                    >
                      {postingNotice ? (
                        <Spinner className="size-3.5" />
                      ) : (
                        <Send className="size-3.5" />
                      )}
                    </Button>
                  </div>
                </FieldGroup>
              </form>
              {announcements.length > 0 && (
                <ItemGroup className="rounded-lg border">
                  {announcements.slice(0, 2).map((a, idx) => (
                    <React.Fragment key={a.id}>
                      <Item size="sm" className="px-2.5 py-2">
                        <ItemMedia>
                          <Megaphone className="size-3.5 text-primary" />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle className="truncate text-xs">
                            {a.title}
                          </ItemTitle>
                        </ItemContent>
                      </Item>
                      {idx < Math.min(2, announcements.length) - 1 && (
                        <ItemSeparator />
                      )}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>
          </div>
        </div>
      )}

      {activeView === "departments" && overview && (
        <DepartmentsSetupPanel
          departments={departments}
          deptSummary={overview.departments_summary}
          onRefresh={() => loadData(true)}
          onSelectDepartment={(deptId) => setSelectedDeptId(deptId)}
        />
      )}

      {activeView === "projects" && (
        <WireframeCard
          title="All projects"
          subtitle="Institution-wide directory across all departments"
          metric={projects.length}
        >
          <ProjectsTable
            projects={projects}
            roles={roles}
            onRefresh={() => loadData(true)}
          />
        </WireframeCard>
      )}

      {activeView === "analytics" && (
        <AnalyticsReportsPanel
          analytics={analytics}
          projects={projects}
          departments={departments}
        />
      )}
      {activeView === "results" && (
        <MarksPipelinePanel
          marks={marks}
          mode="principal"
          onRefresh={() => loadData(true)}
        />
      )}
      {activeView === "announcements" && (
        <div className="space-y-6">
          <PrincipalQueriesPanel canCreate departments={departments} />
          <AnnouncementsPanel
            announcements={announcements}
            departments={departments}
            canPost
            onRefresh={() => loadData(true)}
          />
        </div>
      )}
      {activeView === "audit" && <AuditLogsPanel logs={auditLogs} />}

      <Dialog
        open={selectedDept !== null}
        onOpenChange={(open) => !open && setSelectedDeptId(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedDept?.name} — Groups &amp; Projects
            </DialogTitle>
            <DialogDescription>
              HOD(s): {selectedDept?.hod_names.join(", ") || "Unassigned"} ·
              Overdue milestones: {selectedDept?.overdue_milestones ?? 0}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-96 pr-3">
            {selectedDeptGroups.length === 0 ? (
              <EmptyState
                title="No groups in this department yet"
                compact
              />
            ) : (
              <ItemGroup className="rounded-lg border">
                {selectedDeptGroups.map((g, idx) => (
                  <React.Fragment key={g.id}>
                    <Item size="sm">
                      <ItemContent>
                        <ItemTitle className="w-full justify-between">
                          <span>{g.name}</span>
                          <StatusBadge status={g.status} />
                        </ItemTitle>
                        <ItemDescription className="text-xs">
                          Members:{" "}
                          {g.members
                            .map((m) => `${m.first_name} ${m.last_name}`.trim())
                            .join(", ") || "None"}
                        </ItemDescription>
                        <p className="text-xs text-muted-foreground">
                          Projects:{" "}
                          {g.projects
                            .map((p) => `${p.title} (${p.status})`)
                            .join(" | ") || "No topic submitted"}
                        </p>
                      </ItemContent>
                    </Item>
                    {idx < selectedDeptGroups.length - 1 && <ItemSeparator />}
                  </React.Fragment>
                ))}
              </ItemGroup>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </RolePageShell>
  );
}

export default function PrincipalDashboardPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <PrincipalDashboardInner />
    </Suspense>
  );
}
