"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { CheckCircle2, Eye, RotateCcw } from "lucide-react";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { AdmincnOverviewGrid } from "@/components/dashboard/shared/admincn-overview-grid";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { buildAdmincnOverviewProps } from "@/lib/admincn-metrics";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import { GroupsPanel } from "@/components/dashboard/groups-panel";
import { ProjectsTable } from "@/components/dashboard/projects-table";
import { MarksPipelinePanel } from "@/components/dashboard/services/academic-workflow-panels";
import { AnnouncementsPanel } from "@/components/dashboard/services/announcements-panel";
import {
  FeedbackMeetingsPanel,
  MilestonesTasksPanel,
  SubmissionsPanel,
} from "@/components/dashboard/services/student-faculty-panels";
import {
  apiFetch,
  workspaceApi,
  type AnnouncementDto,
  type FeedbackDto,
  type GroupDto,
  type MeetingLogDto,
  type MilestoneDto,
  type ProjectDto,
  type ProjectMarksDto,
  type SubmissionDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getMenuConfigForPath } from "@/lib/role-menus";

const FACULTY_CFG = getMenuConfigForPath("/dashboard/mentor", "FACULTY");

type ReviewQueueItem =
  | {
      kind: "PROPOSAL";
      id: string;
      title: string;
      subtitle: string;
      detail: string;
      project: ProjectDto;
    }
  | {
      kind: "SUBMISSION";
      id: string;
      title: string;
      subtitle: string;
      detail: string;
      sub: SubmissionDto;
    };

function FacultyDashboardInner() {
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "dashboard";
  const { data: session } = useSession();

  const [overview, setOverview] = useState<WorkspaceOverviewDto | null>(null);
  const [groups, setGroups] = useState<GroupDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [milestones, setMilestones] = useState<MilestoneDto[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionDto[]>([]);
  const [feedback, setFeedback] = useState<FeedbackDto[]>([]);
  const [meetings, setMeetings] = useState<MeetingLogDto[]>([]);
  const [marks, setMarks] = useState<ProjectMarksDto[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeQueueItem, setActiveQueueItem] =
    useState<ReviewQueueItem | null>(null);
  const [reviewComment, setReviewComment] = useState("");
  const [busyReview, setBusyReview] = useState(false);

  const [quickProjectId, setQuickProjectId] = useState("");
  const [quickComment, setQuickComment] = useState("");
  const [quickMode, setQuickMode] = useState<"FEEDBACK" | "MEETING">(
    "FEEDBACK"
  );

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, grps, projs, mss, subs, fbs, mtgs, mrks, anns] =
        await Promise.all([
          workspaceApi.overview(),
          apiFetch<GroupDto[]>("/groups?limit=100"),
          apiFetch<ProjectDto[]>("/projects?limit=100"),
          workspaceApi.listMilestones(),
          workspaceApi.listSubmissions(),
          workspaceApi.listFeedback(),
          workspaceApi.listMeetings(),
          workspaceApi.listMarks(),
          workspaceApi.listAnnouncements(),
        ]);
      setOverview(ov);
      setGroups(grps);
      setProjects(projs);
      setMilestones(mss);
      setSubmissions(subs);
      setFeedback(fbs);
      setMeetings(mtgs);
      setMarks(mrks);
      setAnnouncements(anns);
      if (projs.length > 0) setQuickProjectId((prev) => prev || projs[0].id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Faculty dashboard."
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

  const userId = session?.user?.id;
  const assignedGroups = groups.filter((g) =>
    g.guide_allocations?.some((a) => a.faculty_id === userId)
  );
  const myGroups = assignedGroups.length > 0 ? assignedGroups : groups;
  const myGroupIds = new Set(myGroups.map((g) => g.id));
  const myProjects = projects.filter((p) => myGroupIds.has(p.group_id));

  const reviewQueue: ReviewQueueItem[] = [
    ...myProjects
      .filter(
        (p) => p.status === "SUBMITTED" || p.status === "UNDER_GUIDE_REVIEW"
      )
      .map(
        (p): ReviewQueueItem => ({
          kind: "PROPOSAL",
          id: p.id,
          title: p.title,
          subtitle: `Topic Proposal · ${p.group_name ?? "Group"}`,
          detail: p.abstract,
          project: p,
        })
      ),
    ...submissions
      .filter((s) => myGroupIds.has(s.group_id) && s.status === "SUBMITTED")
      .map(
        (s): ReviewQueueItem => ({
          kind: "SUBMISSION",
          id: s.id,
          title: `${s.file_name} (v${s.version})`,
          subtitle: `Milestone Submission · ${s.group_name}`,
          detail: `Milestone: ${s.milestone_title ?? "General"}\nPath: ${s.file_path}\nNotes: ${s.notes ?? "None"}`,
          sub: s,
        })
      ),
  ];

  async function decideQueueItem(approve: boolean) {
    if (!activeQueueItem) return;
    setBusyReview(true);
    try {
      if (activeQueueItem.kind === "PROPOSAL") {
        await apiFetch(`/projects/${activeQueueItem.id}/review`, {
          method: "POST",
          body: JSON.stringify({
            status: approve ? "HOD_REVIEW" : "CHANGES_REQUESTED",
            review_notes:
              reviewComment.trim() ||
              (approve
                ? "Cleared by guide for HOD approval."
                : "Please revise and resubmit."),
          }),
        });
      } else {
        await workspaceApi.reviewSubmission(activeQueueItem.id, {
          status: approve ? "APPROVED" : "RETURNED",
          notes: reviewComment.trim() || undefined,
        });
      }
      toast.success(
        approve ? "Approved and forwarded." : "Returned with comments."
      );
      setActiveQueueItem(null);
      setReviewComment("");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit decision."
      );
    } finally {
      setBusyReview(false);
    }
  }

  async function handleQuickLogOrFeedback(e: React.FormEvent) {
    e.preventDefault();
    const pid = quickProjectId || myProjects[0]?.id;
    if (!pid || !quickComment.trim()) return;
    try {
      if (quickMode === "FEEDBACK") {
        await workspaceApi.createFeedback({
          project_id: pid,
          message: quickComment.trim(),
        });
        toast.success("Feedback written for group.");
      } else {
        await workspaceApi.createMeeting({
          project_id: pid,
          summary: quickComment.trim(),
        });
        toast.success("Meeting recorded.");
      }
      setQuickComment("");
      await loadData(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save entry.");
    }
  }

  if (loading && !overview) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="Could not load Faculty Dashboard"
        description={error}
        onRetry={() => loadData()}
      />
    );
  }

  const roles = session?.user?.roles ?? ["FACULTY"];

  return (
    <RolePageShell
      config={FACULTY_CFG}
      activeView={activeView}
      refreshing={refreshing}
      onRefresh={() => loadData(true)}
    >
      {activeView === "dashboard" && overview && (
        <div className="space-y-4">
          <AdmincnOverviewGrid
            {...buildAdmincnOverviewProps({
              roleLabel: "Faculty",
              overview,
              groups: myGroups,
              projects: myProjects,
              marks,
            })}
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Review queue"
              subtitle="Topic proposals and milestone submissions · Approve or return with comments"
              metric={reviewQueue.length}
              highlighted
              className="lg:col-span-7"
            >
              {reviewQueue.length === 0 ? (
                <EmptyState
                  title="No proposals or submissions waiting for review"
                  compact
                />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {reviewQueue.map((item, idx) => (
                    <React.Fragment key={`${item.kind}-${item.id}`}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle className="text-xs">
                            <Badge variant="outline" className="text-xs">
                              {item.kind}
                            </Badge>
                            <span>{item.title}</span>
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
                            onClick={() => setActiveQueueItem(item)}
                          >
                            <Eye className="mr-1 size-3.5" /> Open Submission
                          </Button>
                        </ItemActions>
                      </Item>
                      {idx < reviewQueue.length - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>

            <WireframeCard
              title="Group progress"
              subtitle="One row per group, current stage, last activity, next deadline"
              className="lg:col-span-5"
            >
              {myGroups.length === 0 ? (
                <EmptyState title="No groups assigned yet" compact />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Group</TableHead>
                      <TableHead>Stage</TableHead>
                      <TableHead>Next Deadline</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myGroups.map((g) => {
                      const proj = g.projects[0];
                      const nextMs = milestones
                        .filter(
                          (m) =>
                            m.group_id === g.id &&
                            m.status !== "APPROVED" &&
                            m.due_date
                        )
                        .sort(
                          (a, b) =>
                            new Date(a.due_date!).getTime() -
                            new Date(b.due_date!).getTime()
                        )[0];
                      return (
                        <TableRow key={g.id}>
                          <TableCell>
                            <div className="text-xs font-medium">{g.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {proj
                                ? `Updated ${new Date(proj.updated_at).toLocaleDateString()}`
                                : "No topic yet"}
                            </div>
                          </TableCell>
                          <TableCell>
                            {proj ? (
                              <StatusBadge status={proj.status} />
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                Draft
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {nextMs?.due_date
                              ? new Date(nextMs.due_date).toLocaleDateString()
                              : "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </WireframeCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Meeting log and feedback"
              subtitle="Record a meeting with a group · Write feedback the group can read"
              className="lg:col-span-7"
              action={
                <Button
                  size="sm"
                  variant="link"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/mentor?view=feedback">Full log</Link>
                </Button>
              }
            >
              <form onSubmit={handleQuickLogOrFeedback}>
                <FieldGroup className="gap-2.5">
                  <div className="flex flex-wrap gap-2">
                    <Select
                      value={quickMode}
                      onValueChange={(v) =>
                        setQuickMode(v as "FEEDBACK" | "MEETING")
                      }
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FEEDBACK">Feedback Note</SelectItem>
                        <SelectItem value="MEETING">Meeting Record</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select
                      value={quickProjectId || myProjects[0]?.id || ""}
                      onValueChange={setQuickProjectId}
                    >
                      <SelectTrigger className="h-8 flex-1 text-xs">
                        <SelectValue placeholder="Select group project" />
                      </SelectTrigger>
                      <SelectContent>
                        {myProjects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.group_name ?? "Group"} — {p.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex gap-2">
                    <Textarea
                      rows={2}
                      value={quickComment}
                      onChange={(e) => setQuickComment(e.target.value)}
                      placeholder={
                        quickMode === "FEEDBACK"
                          ? "Write feedback visible to the student group..."
                          : "Summarize meeting discussion..."
                      }
                      className="min-h-[54px] text-xs"
                      required
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className="h-auto px-3 text-xs"
                    >
                      Save
                    </Button>
                  </div>
                </FieldGroup>
              </form>
            </WireframeCard>

            <WireframeCard
              title="Marks entry"
              subtitle="Score each group with the department rubric"
              className="lg:col-span-5"
              action={
                <Button size="sm" className="h-7 text-xs" asChild>
                  <Link href="/dashboard/mentor?view=marks">
                    Open Rubric Scorer
                  </Link>
                </Button>
              }
            >
              {marks.length === 0 ? (
                <EmptyState title="No scoring entries yet" compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {marks.slice(0, 3).map((m, idx) => (
                    <React.Fragment key={m.project_id}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle className="truncate text-xs">
                            {m.group_name}
                          </ItemTitle>
                          <ItemDescription className="truncate text-xs">
                            {m.project_title}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Badge variant="outline" className="shrink-0 text-xs">
                            {m.total_marks !== null &&
                            m.total_marks !== undefined
                              ? `${m.total_marks}/100`
                              : "Not scored"}
                          </Badge>
                        </ItemActions>
                      </Item>
                      {idx < Math.min(3, marks.length) - 1 && (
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

      {activeView === "groups" && (
        <GroupsPanel
          groups={myGroups}
          mentors={[]}
          roles={roles}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "proposals" && (
        <WireframeCard
          title="Proposals"
          subtitle="Topic proposals from assigned groups"
          metric={myProjects.length}
        >
          <ProjectsTable
            projects={myProjects}
            roles={roles}
            onRefresh={() => loadData(true)}
          />
        </WireframeCard>
      )}

      {activeView === "milestones" && (
        <div className="space-y-4">
          <MilestonesTasksPanel
            milestones={milestones}
            projects={myProjects}
            mode="faculty"
            onRefresh={() => loadData(true)}
          />
          <SubmissionsPanel
            submissions={submissions}
            projects={myProjects}
            milestones={milestones}
            mode="faculty"
            onRefresh={() => loadData(true)}
          />
        </div>
      )}

      {activeView === "feedback" && (
        <FeedbackMeetingsPanel
          feedback={feedback}
          meetings={meetings}
          projects={myProjects}
          mode="faculty"
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "marks" && (
        <MarksPipelinePanel
          marks={marks}
          mode="faculty"
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "announcements" && (
        <AnnouncementsPanel
          announcements={announcements}
          canPost
          departmentId={overview?.department_id}
          onRefresh={() => loadData(true)}
        />
      )}

      <Dialog
        open={activeQueueItem !== null}
        onOpenChange={(open) => !open && setActiveQueueItem(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeQueueItem?.title}</DialogTitle>
            <DialogDescription>{activeQueueItem?.subtitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="whitespace-pre-wrap rounded-lg border bg-muted/40 p-3">
              {activeQueueItem?.detail}
            </div>
            {activeQueueItem?.kind === "PROPOSAL" && (
              <div className="flex items-center justify-between rounded-lg border p-2.5">
                <span className="font-medium">Proposal Attachment</span>
                <PdfPreviewDialog
                  projectId={activeQueueItem.project.id}
                  projectTitle={activeQueueItem.project.title}
                  fileName={activeQueueItem.project.pdf_file_name}
                  fileSize={activeQueueItem.project.pdf_file_size}
                />
              </div>
            )}
            <Field>
              <FieldLabel htmlFor="mentor-review-notes">
                Review notes or requested changes
              </FieldLabel>
              <Textarea
                id="mentor-review-notes"
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Write approval notes or requested changes..."
              />
            </Field>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              disabled={busyReview}
              onClick={() => decideQueueItem(false)}
            >
              <RotateCcw className="mr-1.5 size-3.5" /> Return with Comments
            </Button>
            <Button disabled={busyReview} onClick={() => decideQueueItem(true)}>
              {busyReview ? (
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

export default function FacultyDashboardPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <FacultyDashboardInner />
    </Suspense>
  );
}
