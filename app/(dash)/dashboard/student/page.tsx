"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  CalendarClock,
  FileUp,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import { GroupsPanel } from "@/components/dashboard/groups-panel";
import {
  MarksPipelinePanel,
  ReviewsSchedulePanel,
} from "@/components/dashboard/services/academic-workflow-panels";
import {
  FeedbackMeetingsPanel,
  MilestonesTasksPanel,
  SubmissionsPanel,
} from "@/components/dashboard/services/student-faculty-panels";
import { ProjectLifecycleStepper } from "@/components/project/lifecycle/stepper";
import {
  apiFetch,
  workspaceApi,
  type FeedbackDto,
  type GroupDto,
  type MeetingLogDto,
  type MilestoneDto,
  type ProjectDto,
  type ProjectMarksDto,
  type ReviewDto,
  type SubmissionDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getMenuConfigForPath } from "@/lib/role-menus";

const STUDENT_CFG = getMenuConfigForPath("/dashboard/student", "STUDENT");

function StudentDashboardInner() {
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
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [marks, setMarks] = useState<ProjectMarksDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [proposalTitle, setProposalTitle] = useState("");
  const [proposalAbstract, setProposalAbstract] = useState("");
  const [proposalDomain, setProposalDomain] = useState("Software Systems");
  const [savingProposal, setSavingProposal] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, grps, projs, mss, subs, fbs, mtgs, revs, mrks] =
        await Promise.all([
          workspaceApi.overview(),
          apiFetch<GroupDto[]>("/groups?limit=20"),
          apiFetch<ProjectDto[]>("/projects?limit=20"),
          workspaceApi.listMilestones(),
          workspaceApi.listSubmissions(),
          workspaceApi.listFeedback(),
          workspaceApi.listMeetings(),
          workspaceApi.listReviews(),
          workspaceApi.listMarks(),
        ]);
      setOverview(ov);
      setGroups(grps);
      setProjects(projs);
      setMilestones(mss);
      setSubmissions(subs);
      setFeedback(fbs);
      setMeetings(mtgs);
      setReviews(revs);
      setMarks(mrks);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Student workspace."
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
  const primaryGroup = groups[0] ?? null;
  const primaryProject = projects[0] ?? null;
  const isGroupLeader = Boolean(
    primaryGroup &&
      (primaryGroup.leader_id === userId ||
        primaryGroup.members.some((m) => m.user_id === userId && m.is_leader))
  );
  const roles = session?.user?.roles ?? ["STUDENT"];

  const lifecycleInfo = useMemo(() => {
    if (marks.some((m) => Boolean(m.published_at))) {
      return { stage: 7, statuses: { 7: "published" } as Record<number, string> };
    }
    if (marks.some((m) => m.locked_by_hod)) {
      return { stage: 6, statuses: { 6: "locked" } as Record<number, string> };
    }
    if (
      reviews.length > 0 ||
      primaryProject?.status === "REVIEW_SCHEDULED" ||
      primaryProject?.status === "EVALUATED"
    ) {
      return { stage: 5, statuses: { 5: "in-progress" } as Record<number, string> };
    }
    if (
      primaryProject?.status === "APPROVED" ||
      primaryProject?.status === "IN_PROGRESS"
    ) {
      return { stage: 4, statuses: { 4: "in-progress" } as Record<number, string> };
    }
    if (primaryProject?.status === "HOD_REVIEW") {
      return { stage: 3, statuses: { 3: "pending-review" } as Record<number, string> };
    }
    if (
      primaryProject?.status === "SUBMITTED" ||
      primaryProject?.status === "UNDER_GUIDE_REVIEW" ||
      primaryProject?.status === "CHANGES_REQUESTED"
    ) {
      return {
        stage: 2,
        statuses: {
          2:
            primaryProject.status === "CHANGES_REQUESTED"
              ? "changes-requested"
              : "pending-review",
        } as Record<number, string>,
      };
    }
    if (primaryGroup) {
      return {
        stage: 1,
        statuses: {
          1: primaryGroup.status === "APPROVED" ? "approved" : "in-progress",
        } as Record<number, string>,
      };
    }
    return { stage: 1, statuses: { 1: "not-started" } as Record<number, string> };
  }, [primaryGroup, primaryProject, reviews, marks]);

  async function handleCreateProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryGroup) {
      toast.error("Create or join a project group first.");
      return;
    }
    setSavingProposal(true);
    try {
      await apiFetch("/projects", {
        method: "POST",
        body: JSON.stringify({
          group_id: primaryGroup.id,
          title: proposalTitle.trim(),
          abstract: proposalAbstract.trim(),
          domain: proposalDomain.trim() || "Software Systems",
        }),
      });
      toast.success("Topic proposal saved as Draft.");
      setProposalTitle("");
      setProposalAbstract("");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save proposal."
      );
    } finally {
      setSavingProposal(false);
    }
  }

  async function handleSubmitProposal(projectId: string) {
    try {
      await apiFetch(`/projects/${projectId}/submit`, { method: "POST" });
      toast.success("Topic proposal submitted to guide.");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit proposal."
      );
    }
  }

  if (loading && !overview) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="Could not load Student Workspace"
        description={error}
        onRetry={() => loadData()}
      />
    );
  }

  const openTasks = milestones.flatMap((m) =>
    m.tasks.filter(
      (t) => t.status !== "DONE" && (!t.assigned_to || t.assigned_to === userId)
    )
  );
  const guideName =
    primaryGroup?.guide_allocations?.find((a) => a.is_primary)?.faculty_name ??
    primaryGroup?.guide_allocations?.[0]?.faculty_name ??
    "Not assigned yet";

  return (
    <RolePageShell
      config={STUDENT_CFG}
      activeView={activeView}
      refreshing={refreshing}
      onRefresh={() => loadData(true)}
    >
      {activeView === "dashboard" && overview && (
        <div className="space-y-4">
          <ProjectLifecycleStepper
            currentStage={lifecycleInfo.stage}
            stageStatuses={lifecycleInfo.statuses}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <WireframeCard
              title="Project stage"
              subtitle="topic status, next step"
              highlighted
              action={
                overview.student_project_status ? (
                  <StatusBadge status={overview.student_project_status} />
                ) : undefined
              }
            >
              <p className="text-xs font-medium text-foreground">
                {overview.student_next_step}
              </p>
            </WireframeCard>

            <WireframeCard
              title="My open tasks"
              subtitle="with due dates"
              metric={overview.student_open_tasks_count}
            >
              {openTasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No open tasks assigned.
                </p>
              ) : (
                <div className="space-y-1">
                  {openTasks.slice(0, 2).map((t) => (
                    <div
                      key={t.id}
                      className="flex justify-between text-xs text-muted-foreground"
                    >
                      <span className="truncate pr-2">{t.title}</span>
                      <span className="shrink-0">
                        {t.due_date
                          ? new Date(t.due_date).toLocaleDateString()
                          : "No date"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </WireframeCard>

            <WireframeCard
              title="Next deadline"
              subtitle="milestone or review"
            >
              {overview.student_next_deadline ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <CalendarClock className="size-3.5 text-primary" />
                    <span className="truncate">
                      {overview.student_next_deadline.title}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(
                      overview.student_next_deadline.due_at
                    ).toLocaleDateString()}{" "}
                    · {overview.student_next_deadline.kind}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No upcoming deadlines
                </p>
              )}
            </WireframeCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <MilestonesTasksPanel
                milestones={milestones}
                projects={projects}
                members={primaryGroup?.members ?? []}
                mode="student"
                onRefresh={() => loadData(true)}
              />
            </div>

            <WireframeCard
              title="My group"
              subtitle="Members and leader, faculty guide, project title"
              className="lg:col-span-5"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  asChild
                >
                  <Link href="/dashboard/student?view=group">Manage</Link>
                </Button>
              }
            >
              {!primaryGroup ? (
                <EmptyState
                  title="Not in a group yet"
                  description="Create a new project team or join an existing one with a join code."
                  icon={Users}
                  compact
                  action={
                    <Button size="sm" asChild>
                      <Link href="/dashboard/student?view=group">
                        Create or Join Group
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Users className="size-4 text-primary" />
                      {primaryGroup.name}
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">
                      {primaryGroup.join_code}
                    </Badge>
                  </div>
                  <div className="space-y-1 rounded border p-2.5">
                    <div className="text-xs text-muted-foreground">
                      Project Title
                    </div>
                    <div className="font-medium">
                      {primaryProject?.title ?? "No proposal created yet"}
                    </div>
                  </div>
                  <div className="space-y-1 rounded border p-2.5">
                    <div className="text-xs text-muted-foreground">
                      Faculty Guide
                    </div>
                    <div className="font-medium">{guideName}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-muted-foreground">
                      Members
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {primaryGroup.members.map((m) => (
                        <Badge
                          key={m.id}
                          variant={m.is_leader ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {m.first_name} {m.last_name}{" "}
                          {m.is_leader ? "(Leader)" : ""}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </WireframeCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Uploads and versions"
              subtitle="Files for each milestone with version history · Only the group leader can submit"
              className="lg:col-span-7"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  asChild
                >
                  <Link href="/dashboard/student?view=uploads">
                    {isGroupLeader ? "Upload Version" : "View Versions"}
                  </Link>
                </Button>
              }
            >
              {!isGroupLeader && (
                <Alert className="border-amber-500/30 bg-amber-500/5 py-2">
                  <Lock className="size-3.5 text-amber-600" />
                  <AlertDescription className="text-xs text-amber-700 dark:text-amber-400">
                    Only the group leader can submit files.
                  </AlertDescription>
                </Alert>
              )}
              {submissions.length === 0 ? (
                <EmptyState
                  title="No milestone files submitted yet"
                  icon={FileUp}
                  compact
                />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {submissions.slice(0, 3).map((s, idx) => (
                    <React.Fragment key={s.id}>
                      <Item size="sm">
                        <ItemMedia variant="icon">
                          <FileUp className="size-3.5 text-primary" />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle className="text-xs">
                            <span className="truncate">{s.file_name}</span>
                            <Badge variant="outline" className="text-xs">
                              v{s.version}
                            </Badge>
                          </ItemTitle>
                        </ItemContent>
                        <ItemActions>
                          <StatusBadge status={s.status} />
                        </ItemActions>
                      </Item>
                      {idx < Math.min(3, submissions.length) - 1 && (
                        <ItemSeparator />
                      )}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>

            <WireframeCard
              title="Feedback and marks"
              subtitle="Guide comments now, marks after publishing"
              className="lg:col-span-5"
              action={
                <Button
                  size="sm"
                  variant="link"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/student?view=reviews">
                    Full breakdown
                  </Link>
                </Button>
              }
            >
              {feedback.length === 0 && marks.length === 0 ? (
                <EmptyState
                  title="No feedback or marks yet"
                  icon={MessageSquare}
                  compact
                />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {feedback.slice(0, 2).map((fb, idx) => (
                    <React.Fragment key={fb.id}>
                      <Item size="sm">
                        <ItemMedia variant="icon">
                          <MessageSquare className="size-3.5 text-primary" />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle className="text-xs">
                            {fb.author_name ?? "Guide"}
                          </ItemTitle>
                          <ItemDescription className="text-xs">
                            {fb.message}
                          </ItemDescription>
                        </ItemContent>
                      </Item>
                      {(idx < Math.min(2, feedback.length) - 1 ||
                        marks.length > 0) && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                  {marks.slice(0, 1).map((m) => (
                    <Item key={m.project_id} size="sm">
                      <ItemContent>
                        <ItemTitle className="text-xs">Published Marks</ItemTitle>
                      </ItemContent>
                      <ItemActions>
                        {m.marks_visible &&
                        m.total_marks !== null &&
                        m.total_marks !== undefined ? (
                          <Badge
                            variant="default"
                            className="bg-emerald-600 text-xs text-white"
                          >
                            {m.total_marks}/100 ({m.grade ?? "—"})
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            Hidden until published
                          </Badge>
                        )}
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>
          </div>
        </div>
      )}

      {activeView === "group" && (
        <GroupsPanel
          groups={groups}
          mentors={[]}
          roles={roles}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "proposal" && (
        <div className="space-y-4">
          <WireframeCard
            title="Create topic proposal"
            subtitle="Submit your group's capstone topic proposal to your guide"
            highlighted
          >
            <form onSubmit={handleCreateProposal}>
              <FieldGroup className="gap-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <Field className="md:col-span-2">
                    <FieldLabel htmlFor="stu-prop-title" className="text-xs">
                      Project Title
                    </FieldLabel>
                    <Input
                      id="stu-prop-title"
                      value={proposalTitle}
                      onChange={(e) => setProposalTitle(e.target.value)}
                      minLength={5}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="stu-prop-domain" className="text-xs">
                      Domain
                    </FieldLabel>
                    <Input
                      id="stu-prop-domain"
                      value={proposalDomain}
                      onChange={(e) => setProposalDomain(e.target.value)}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="stu-prop-abs" className="text-xs">
                    Abstract (min 20 characters)
                  </FieldLabel>
                  <Textarea
                    id="stu-prop-abs"
                    rows={3}
                    value={proposalAbstract}
                    onChange={(e) => setProposalAbstract(e.target.value)}
                    minLength={20}
                    required
                  />
                </Field>
                <div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={savingProposal || !primaryGroup}
                  >
                    {savingProposal ? (
                      <Spinner className="mr-1.5 size-3.5" />
                    ) : (
                      <Plus className="mr-1.5 size-3.5" />
                    )}
                    Save Proposal Draft
                  </Button>
                </div>
              </FieldGroup>
            </form>
          </WireframeCard>

          <WireframeCard
            title="Our proposals"
            subtitle="Draft and submitted project topics"
            metric={projects.length}
          >
            {projects.length === 0 ? (
              <EmptyState title="No proposals drafted yet" compact />
            ) : (
              <ItemGroup className="rounded-lg border">
                {projects.map((p, idx) => (
                  <React.Fragment key={p.id}>
                    <Item size="sm" className="flex-col items-stretch gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{p.title}</span>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {p.abstract}
                      </p>
                      {(p.status === "DRAFT" ||
                        p.status === "CHANGES_REQUESTED") && (
                        <div>
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handleSubmitProposal(p.id)}
                          >
                            <Send className="mr-1.5 size-3.5" /> Submit
                            Proposal to Guide
                          </Button>
                        </div>
                      )}
                    </Item>
                    {idx < projects.length - 1 && <ItemSeparator />}
                  </React.Fragment>
                ))}
              </ItemGroup>
            )}
          </WireframeCard>
        </div>
      )}

      {activeView === "milestones" && (
        <MilestonesTasksPanel
          milestones={milestones}
          projects={projects}
          members={primaryGroup?.members ?? []}
          mode="student"
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "uploads" && (
        <SubmissionsPanel
          submissions={submissions}
          projects={projects}
          milestones={milestones}
          mode="student"
          isGroupLeader={isGroupLeader}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "feedback" && (
        <FeedbackMeetingsPanel
          feedback={feedback}
          meetings={meetings}
          projects={projects}
          mode="student"
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "reviews" && (
        <div className="space-y-4">
          <ReviewsSchedulePanel
            reviews={reviews}
            projects={projects}
            mode="student"
            onRefresh={() => loadData(true)}
          />
          <MarksPipelinePanel
            marks={marks}
            mode="student"
            onRefresh={() => loadData(true)}
          />
        </div>
      )}
    </RolePageShell>
  );
}

export default function StudentDashboardPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <StudentDashboardInner />
    </Suspense>
  );
}
