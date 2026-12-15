"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { CheckCircle2, Eye, Lock, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { AdmincnOverviewGrid } from "@/components/dashboard/shared/admincn-overview-grid";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { buildAdmincnOverviewProps } from "@/lib/admincn-metrics";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import { GroupsPanel } from "@/components/dashboard/groups-panel";
import { ProjectsTable } from "@/components/dashboard/projects-table";
import {
  CoordinatorAssignPanel,
  MarksPipelinePanel,
  ReviewsSchedulePanel,
} from "@/components/dashboard/services/academic-workflow-panels";
import { MarksVisibilityPanel } from "@/components/dashboard/services/marks-visibility-panel";
import { AnalyticsReportsPanel } from "@/components/dashboard/services/analytics-reports-panel";
import {
  apiFetch,
  workspaceApi,
  type AnalyticsDto,
  type CoordinatorBatchDto,
  type GroupDto,
  type ProjectDto,
  type ProjectMarksDto,
  type ReviewDto,
  type UserDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getMenuConfigForPath } from "@/lib/role-menus";

const HOD_CFG = getMenuConfigForPath("/dashboard/hod", "HOD");

type ApprovalItem =
  | {
      kind: "TOPIC";
      id: string;
      title: string;
      subtitle: string;
      detail: string;
      project: ProjectDto;
    }
  | {
      kind: "GROUP";
      id: string;
      title: string;
      subtitle: string;
      detail: string;
      group: GroupDto;
    }
  | {
      kind: "GUIDE";
      id: string;
      title: string;
      subtitle: string;
      detail: string;
      groupId: string;
      allocId: string;
    };

function HodDashboardInner() {
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "dashboard";
  const { data: session } = useSession();

  const [overview, setOverview] = useState<WorkspaceOverviewDto | null>(null);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [groups, setGroups] = useState<GroupDto[]>([]);
  const [mentors, setMentors] = useState<UserDto[]>([]);
  const [coordinators, setCoordinators] = useState<CoordinatorBatchDto[]>([]);
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [marks, setMarks] = useState<ProjectMarksDto[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeItem, setActiveItem] = useState<ApprovalItem | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, projs, grps, facultyUsers, coords, revs, mrks, anl] =
        await Promise.all([
          workspaceApi.overview(),
          apiFetch<ProjectDto[]>("/projects?limit=100"),
          apiFetch<GroupDto[]>("/groups?limit=100"),
          apiFetch<UserDto[]>("/admin/users?role=FACULTY&limit=100"),
          workspaceApi.listCoordinators(),
          workspaceApi.listReviews(),
          workspaceApi.listMarks(),
          workspaceApi.analytics(),
        ]);
      setOverview(ov);
      setProjects(projs);
      setGroups(grps);
      setMentors(facultyUsers);
      setCoordinators(coords);
      setReviews(revs);
      setMarks(mrks);
      setAnalytics(anl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load HOD dashboard."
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

  const queueItems: ApprovalItem[] = [
    ...projects
      .filter((p) => p.status === "HOD_REVIEW")
      .map(
        (p): ApprovalItem => ({
          kind: "TOPIC",
          id: p.id,
          title: p.title,
          subtitle: `Topic Proposal · ${p.group_name ?? "Group"}`,
          detail: p.abstract,
          project: p,
        })
      ),
    ...groups
      .filter((g) => g.status === "DRAFT")
      .map(
        (g): ApprovalItem => ({
          kind: "GROUP",
          id: g.id,
          title: g.name,
          subtitle: `Group Approval · ${g.members.length} member(s)`,
          detail:
            g.members
              .map((m) => `${m.first_name} ${m.last_name} (${m.roll_no})`)
              .join(", ") || "Pending roster",
          group: g,
        })
      ),
    ...groups.flatMap((g) =>
      (g.guide_allocations ?? [])
        .filter((a) => !a.approved_by_hod)
        .map(
          (a): ApprovalItem => ({
            kind: "GUIDE",
            id: a.id,
            title: `${g.name} -> ${a.faculty_name ?? "Faculty"}`,
            subtitle: "Guide Allocation from Coordinator",
            detail: `Primary guide ${a.faculty_name ?? "selected faculty"} assigned to group ${g.name}.`,
            groupId: g.id,
            allocId: a.id,
          })
        )
    ),
  ];

  async function processQueueItem(item: ApprovalItem, approve: boolean) {
    setBusy(true);
    try {
      if (item.kind === "TOPIC") {
        await apiFetch(`/projects/${item.id}/review`, {
          method: "POST",
          body: JSON.stringify({
            status: approve ? "APPROVED" : "CHANGES_REQUESTED",
            review_notes:
              reason.trim() ||
              (approve
                ? "Approved by HOD."
                : "Returned by HOD for revision."),
          }),
        });
      } else if (item.kind === "GROUP") {
        await apiFetch(
          `/groups/${item.id}/${approve ? "approve" : "reject"}`,
          {
            method: "POST",
          }
        );
      } else if (item.kind === "GUIDE") {
        if (!approve) {
          toast.info("Coordinate with Coordinator to reassign guide.");
          setBusy(false);
          return;
        }
        await apiFetch(`/groups/${item.groupId}/guide/${item.allocId}/approve`, {
          method: "POST",
        });
      }
      toast.success(
        approve ? "Approved successfully." : "Sent back with comments."
      );
      setActiveItem(null);
      setReason("");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to process approval."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickApproveReview(reviewId: string) {
    try {
      await workspaceApi.approveReview(reviewId);
      toast.success("Review schedule approved.");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to approve schedule."
      );
    }
  }

  async function handleQuickLockMarks(projectId: string) {
    try {
      await workspaceApi.lockMarks(projectId);
      toast.success("Compiled marks locked for Principal.");
      await loadData(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to lock marks.");
    }
  }

  if (loading && !overview) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="Could not load HOD Console"
        description={error}
        onRetry={() => loadData()}
      />
    );
  }

  const roles = session?.user?.roles ?? ["HOD"];
  const marksToLock = marks.filter(
    (m) => m.submitted_to_hod && !m.locked_by_hod
  );

  return (
    <RolePageShell
      config={HOD_CFG}
      activeView={activeView}
      refreshing={refreshing}
      onRefresh={() => loadData(true)}
    >
      {activeView === "dashboard" && overview && (
        <div className="space-y-4">
          <AdmincnOverviewGrid
            {...buildAdmincnOverviewProps({
              roleLabel: "HOD",
              overview,
              groups,
              projects,
              marks,
              reviews,
              analytics,
            })}
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Approval queue"
              subtitle="Topics, groups and guide allocations · Open an item, approve or send back"
              metric={queueItems.length}
              highlighted
              className="lg:col-span-7"
            >
              {queueItems.length === 0 ? (
                <EmptyState
                  title="No items waiting for HOD approval"
                  compact
                />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {queueItems.map((item, idx) => (
                    <React.Fragment key={`${item.kind}-${item.id}`}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle className="text-xs">
                            <Badge variant="outline" className="text-xs">
                              {item.kind}
                            </Badge>
                            <span className="truncate">{item.title}</span>
                          </ItemTitle>
                          <ItemDescription className="text-xs">
                            {item.subtitle}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => setActiveItem(item)}
                          >
                            <Eye className="mr-1 size-3.5" /> Open Details
                          </Button>
                        </ItemActions>
                      </Item>
                      {idx < queueItems.length - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>

            <WireframeCard
              title="Coordinators"
              subtitle="Current coordinator per batch, appoint or change"
              className="lg:col-span-5"
              action={
                <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
                  <Link href="/dashboard/hod?view=coordinators">Manage</Link>
                </Button>
              }
            >
              {coordinators.length === 0 ? (
                <EmptyState title="No batch coordinators" compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {coordinators.map((c, idx) => (
                    <React.Fragment key={c.batch_id}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle className="text-xs">{c.batch_name}</ItemTitle>
                          <ItemDescription className="text-xs">
                            {c.academic_year_name}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Badge
                            variant={c.coordinator_name ? "secondary" : "outline"}
                            className="text-xs"
                          >
                            {c.coordinator_name ?? "Unassigned"}
                          </Badge>
                        </ItemActions>
                      </Item>
                      {idx < coordinators.length - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Review schedule"
              subtitle="Upcoming review rounds and panels · Approve the schedule set by coordinator"
              className="lg:col-span-7"
              action={
                <Button
                  size="sm"
                  variant="link"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/hod?view=reviews">All reviews</Link>
                </Button>
              }
            >
              {reviews.length === 0 ? (
                <EmptyState title="No reviews scheduled yet" compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {reviews.slice(0, 3).map((rv, idx) => (
                    <React.Fragment key={rv.id}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle className="text-xs">
                            {rv.title ?? "Review"} — {rv.group_name}
                          </ItemTitle>
                          <ItemDescription className="text-xs">
                            {rv.panel ?? "Panel TBA"} · Room {rv.room ?? "TBA"}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          {rv.approved_by_hod ? (
                            <Badge
                              variant="outline"
                              className="text-xs text-emerald-600 dark:text-emerald-400"
                            >
                              Approved
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => handleQuickApproveReview(rv.id)}
                            >
                              <CheckCircle2 className="mr-1 size-3.5" /> Approve
                              Schedule
                            </Button>
                          )}
                        </ItemActions>
                      </Item>
                      {idx < Math.min(3, reviews.length) - 1 && (
                        <ItemSeparator />
                      )}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>

            <WireframeCard
              title="Marks to lock"
              subtitle="Compiled marks: verify, then lock for the principal"
              className="lg:col-span-5"
              action={
                <Button
                  size="sm"
                  variant="link"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/hod?view=marks">All marks</Link>
                </Button>
              }
            >
              {marksToLock.length === 0 ? (
                <EmptyState
                  title="No compiled marks awaiting HOD lock"
                  compact
                />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {marksToLock.map((m, idx) => (
                    <React.Fragment key={m.project_id}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle className="truncate text-xs">
                            {m.project_title}
                          </ItemTitle>
                          <ItemDescription className="text-xs">
                            {m.group_name} · {m.total_marks ?? 0}/100 (
                            {m.grade ?? "—"})
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Button
                            size="sm"
                            className="h-7 shrink-0 text-xs"
                            onClick={() => handleQuickLockMarks(m.project_id)}
                          >
                            <Lock className="mr-1 size-3.5" /> Lock
                          </Button>
                        </ItemActions>
                      </Item>
                      {idx < marksToLock.length - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>
          </div>
        </div>
      )}

      {activeView === "approvals" && (
        <WireframeCard
          title="Approvals"
          subtitle="Topics, groups, and guide allocations awaiting HOD sign-off"
          metric={queueItems.length}
          highlighted
        >
          {queueItems.length === 0 ? (
            <EmptyState
              title="All pending approvals are cleared"
              icon={CheckCircle2}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {queueItems.map((item, idx) => (
                <React.Fragment key={`${item.kind}-${item.id}`}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle>
                        <Badge variant="outline">{item.kind}</Badge>
                        <span>{item.title}</span>
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {item.detail}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button size="sm" onClick={() => setActiveItem(item)}>
                        Review &amp; Decide
                      </Button>
                    </ItemActions>
                  </Item>
                  {idx < queueItems.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>
      )}

      {activeView === "groups-projects" && (
        <div className="space-y-4">
          <WireframeCard
            title="Groups and projects"
            subtitle="Department groups, members, and project lifecycle stage"
          >
            <ProjectsTable
              projects={projects}
              roles={roles}
              onRefresh={() => loadData(true)}
            />
          </WireframeCard>
          <GroupsPanel
            groups={groups}
            mentors={mentors}
            roles={roles}
            onRefresh={() => loadData(true)}
          />
        </div>
      )}

      {activeView === "guide-allocation" && (
        <GroupsPanel
          groups={groups}
          mentors={mentors}
          roles={roles}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "coordinators" && (
        <CoordinatorAssignPanel
          coordinators={coordinators}
          canAssign
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "reviews" && (
        <ReviewsSchedulePanel
          reviews={reviews}
          projects={projects}
          mode="hod"
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "marks" && (
        <div className="space-y-6">
          <MarksVisibilityPanel
            mode="HOD"
            departmentId={overview?.department_id}
          />
          <MarksPipelinePanel
            marks={marks}
            mode="hod"
            onRefresh={() => loadData(true)}
          />
        </div>
      )}

      {activeView === "reports" && (
        <AnalyticsReportsPanel
          analytics={analytics}
          projects={projects}
          title="Department Reports"
        />
      )}

      <Dialog
        open={activeItem !== null}
        onOpenChange={(open) => !open && setActiveItem(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeItem?.title}</DialogTitle>
            <DialogDescription>{activeItem?.subtitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="whitespace-pre-wrap rounded-lg border bg-muted/40 p-3">
              {activeItem?.detail}
            </div>
            {activeItem?.kind === "TOPIC" && (
              <div className="flex items-center justify-between rounded-lg border p-2.5">
                <span className="font-medium">Proposal PDF</span>
                <PdfPreviewDialog
                  projectId={activeItem.project.id}
                  projectTitle={activeItem.project.title}
                  fileName={activeItem.project.pdf_file_name}
                  fileSize={activeItem.project.pdf_file_size}
                />
              </div>
            )}
            <Field>
              <FieldLabel htmlFor="hod-decision-reason">
                Approval note or revision feedback
              </FieldLabel>
              <Textarea
                id="hod-decision-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Approval note or reason for sending back..."
              />
            </Field>
          </div>
          <DialogFooter className="gap-2">
            {activeItem?.kind !== "GUIDE" && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => activeItem && processQueueItem(activeItem, false)}
              >
                <RotateCcw className="mr-1.5 size-3.5" /> Send Back
              </Button>
            )}
            <Button
              disabled={busy}
              onClick={() => activeItem && processQueueItem(activeItem, true)}
            >
              {busy ? (
                <Spinner className="mr-1.5 size-3.5" />
              ) : (
                <CheckCircle2 className="mr-1.5 size-3.5" />
              )}
              Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </RolePageShell>
  );
}

export default function HodDashboardPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <HodDashboardInner />
    </Suspense>
  );
}
