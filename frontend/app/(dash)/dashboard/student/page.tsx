"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileText,
  FileUp,
  FolderKanban,
  GraduationCap,
  ListTodo,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { StudentProposalForm } from "@/components/appform/student-proposal-form";
import { AdmincnOverviewGrid } from "@/components/dashboard/shared/admincn-overview-grid";
import { EditCountdownBadge } from "@/components/dashboard/shared/edit-countdown-badge";
import { buildAdmincnOverviewProps } from "@/lib/admincn-metrics";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import { PublicProjectsPanel } from "@/components/dashboard/shared/public-projects-panel";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { DashboardStatCard } from "@/components/dashboard/shared/stat-card";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import { WorkflowTimelineCard } from "@/components/dashboard/shared/workflow-timeline-card";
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

function formatDate(value?: string | null) {
  if (!value) return "No date";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "No date";
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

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
      setError(err instanceof Error ? err.message : "Failed to load Student workspace.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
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
    if (reviews.length > 0 || primaryProject?.status === "REVIEW_SCHEDULED" || primaryProject?.status === "EVALUATED") {
      return { stage: 5, statuses: { 5: "in-progress" } as Record<number, string> };
    }
    if (primaryProject?.status === "APPROVED" || primaryProject?.status === "IN_PROGRESS") {
      return { stage: 4, statuses: { 4: "in-progress" } as Record<number, string> };
    }
    if (primaryProject?.status === "HOD_REVIEW") {
      return { stage: 3, statuses: { 3: "pending-review" } as Record<number, string> };
    }
    if (primaryProject?.status === "SUBMITTED" || primaryProject?.status === "UNDER_GUIDE_REVIEW" || primaryProject?.status === "CHANGES_REQUESTED") {
      return {
        stage: 2,
        statuses: { 2: primaryProject.status === "CHANGES_REQUESTED" ? "changes-requested" : "pending-review" } as Record<number, string>,
      };
    }
    if (primaryGroup) {
      return { stage: 1, statuses: { 1: primaryGroup.status === "APPROVED" ? "approved" : "in-progress" } as Record<number, string> };
    }
    return { stage: 1, statuses: { 1: "not-started" } as Record<number, string> };
  }, [primaryGroup, primaryProject, reviews, marks]);

  const openTasks = useMemo(
    () =>
      milestones.flatMap((m) =>
        m.tasks
          .filter((t) => t.status !== "DONE" && (!t.assigned_to || t.assigned_to === userId))
          .map((t) => ({ ...t, milestoneTitle: m.title }))
      ),
    [milestones, userId]
  );

  const completedTasks = useMemo(() => milestones.flatMap((m) => m.tasks).filter((t) => t.status === "DONE").length, [milestones]);
  const totalTasks = useMemo(() => milestones.flatMap((m) => m.tasks).length, [milestones]);
  const taskProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const upcomingDeadlines = useMemo(() => {
    const items: { title: string; date: string; kind: string }[] = [];
    milestones.forEach((m) => { if (m.due_date) items.push({ title: m.title, date: m.due_date, kind: "Milestone" }); });
    reviews.forEach((r) => { if (r.scheduled_at) items.push({ title: r.title ?? "Review", date: r.scheduled_at, kind: "Review" }); });
    return items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).slice(0, 4);
  }, [milestones, reviews]);

  const guideName =
    primaryGroup?.guide_allocations?.find((a) => a.is_primary)?.faculty_name ??
    primaryGroup?.guide_allocations?.[0]?.faculty_name ??
    "Not assigned yet";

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
      toast.success("Topic proposal saved as draft.");
      setProposalTitle("");
      setProposalAbstract("");
      await loadData(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save proposal.");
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
      toast.error(err instanceof Error ? err.message : "Failed to submit proposal.");
    }
  }

  if (loading && !overview) return <LoadingState />;
  if (error) {
    return <ErrorState title="Could not load Student Workspace" description={error} onRetry={() => loadData()} />;
  }

  const quickServices = [
    { title: "My Group", desc: "Members, join code & guide", href: "/dashboard/student?view=group", icon: Users },
    { title: "Topic Proposal", desc: "Draft and submit your idea", href: "/dashboard/student?view=proposal", icon: FileText },
    { title: "Tasks & Milestones", desc: "Track deliverables and progress", href: "/dashboard/student?view=milestones", icon: Target },
    { title: "Uploads", desc: "Submit files and versions", href: "/dashboard/student?view=uploads", icon: FileUp },
    { title: "Feedback", desc: "Guide comments and meetings", href: "/dashboard/student?view=feedback", icon: MessageSquare },
    { title: "Reviews & Marks", desc: "Schedules, scores and grades", href: "/dashboard/student?view=reviews", icon: GraduationCap },
  ];

  return (
    <RolePageShell config={STUDENT_CFG} activeView={activeView} refreshing={refreshing} onRefresh={() => loadData(true)}>
      {activeView === "dashboard" && overview && (
        <div className="space-y-6">
          <Card className="shadow-xs">
            <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
              <div className="space-y-2">
                <Badge variant="secondary" className="w-fit gap-1.5">
                  <Sparkles className="size-3.5 text-primary" />
                  Student Workspace
                </Badge>
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">Welcome back{session?.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{overview.student_next_step ?? "Track your project, tasks, feedback, and submissions in one place."}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {primaryGroup && <EditCountdownBadge editDeadline={primaryGroup.edit_deadline} status={primaryGroup.status} />}
                <Button asChild>
                  <Link href="/appform"><Plus className="mr-1.5 size-4" />Registration Wizard</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/dashboard/student?view=public-projects">Public Projects <ArrowUpRight className="ml-1.5 size-4" /></Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <AdmincnOverviewGrid
            {...buildAdmincnOverviewProps({
              roleLabel: "Student",
              overview,
              groups,
              projects,
              marks,
              reviews,
            })}
          />

          <ProjectLifecycleStepper currentStage={lifecycleInfo.stage} stageStatuses={lifecycleInfo.statuses} />

          {primaryGroup && <WorkflowTimelineCard group={primaryGroup} />}

          {primaryGroup && primaryGroup.projects.length > 0 && (
            <WireframeCard
              title="Submitted Project Proposals"
              subtitle="All 3 preference proposals, visibility settings, PDFs, and review feedback"
              action={<Button size="sm" variant="outline" className="h-7 text-xs" asChild><Link href="/appform">Manage in Wizard</Link></Button>}
            >
              <div className="grid gap-3 md:grid-cols-3">
                {primaryGroup.projects.map((p) => (
                  <div key={p.id} className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 ${p.is_selected ? "border-emerald-500/40 bg-emerald-500/5" : ""}`}>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <Badge variant="outline" className="text-[11px]">Pref #{p.preference_order ?? 1}</Badge>
                        {p.is_selected ? (
                          <Badge className="bg-emerald-600 text-white text-[11px]">Selected</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[11px]">{p.visibility ?? "PRIVATE"}</Badge>
                        )}
                      </div>
                      <p className="text-sm font-semibold leading-snug">{p.title}</p>
                      <p className="line-clamp-3 text-xs text-muted-foreground">{p.abstract}</p>
                      {p.guide_comment && (
                        <p className="rounded bg-muted/50 p-2 text-[11px]">
                          <span className="font-medium">Guide:</span> {p.guide_comment}
                        </p>
                      )}
                      {p.hod_comment && (
                        <p className="rounded bg-muted/50 p-2 text-[11px]">
                          <span className="font-medium">HOD:</span> {p.hod_comment}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t pt-2">
                      <StatusBadge status={p.status} />
                      <PdfPreviewDialog projectId={p.id} projectTitle={p.title} fileName={p.pdf_file_name} fileSize={p.pdf_file_size} />
                    </div>
                  </div>
                ))}
              </div>
            </WireframeCard>
          )}

          <div className="grid gap-4 xl:grid-cols-12">
            <WireframeCard title="Project Progress" subtitle="Your current milestone completion at a glance" className="xl:col-span-8" highlighted>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{primaryProject?.title ?? "No project selected yet"}</p>
                    <p className="text-xs text-muted-foreground">{primaryProject?.domain ?? "Choose a domain when creating your proposal"}</p>
                  </div>
                  {overview.student_project_status ? <StatusBadge status={overview.student_project_status} /> : <Badge variant="secondary">No status</Badge>}
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Task completion</span>
                    <span className="font-medium text-foreground">{taskProgress}%</span>
                  </div>
                  <Progress value={taskProgress} className="h-2" />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border bg-background p-3">
                    <p className="text-xs text-muted-foreground">Guide</p>
                    <p className="mt-1 text-sm font-medium">{guideName}</p>
                  </div>
                  <div className="rounded-lg border bg-background p-3">
                    <p className="text-xs text-muted-foreground">Group</p>
                    <p className="mt-1 text-sm font-medium">{primaryGroup?.name ?? "No group yet"}</p>
                  </div>
                  <div className="rounded-lg border bg-background p-3">
                    <p className="text-xs text-muted-foreground">Next deadline</p>
                    <p className="mt-1 text-sm font-medium">{overview.student_next_deadline ? formatDate(overview.student_next_deadline.due_at) : "No upcoming deadline"}</p>
                  </div>
                </div>
              </div>
            </WireframeCard>

            <WireframeCard title="Upcoming Deadlines" subtitle="Milestones and review schedules" className="xl:col-span-4">
              {upcomingDeadlines.length === 0 ? (
                <EmptyState title="No upcoming deadlines" description="Milestone and review dates will appear here." icon={CalendarClock} compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {upcomingDeadlines.map((item, idx) => (
                    <React.Fragment key={`${item.kind}-${item.title}-${idx}`}>
                      <Item size="sm">
                        <ItemMedia variant="icon"><CalendarClock className="size-3.5 text-primary" /></ItemMedia>
                        <ItemContent>
                          <ItemTitle className="text-xs">{item.title}</ItemTitle>
                          <ItemDescription className="text-xs">{item.kind} • {formatDate(item.date)}</ItemDescription>
                        </ItemContent>
                      </Item>
                      {idx < upcomingDeadlines.length - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold tracking-tight">Workspace Services</h3>
                <p className="text-xs text-muted-foreground">Everything you need to manage your capstone project.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {quickServices.map((svc) => (
                <Link key={svc.href} href={svc.href} className="group">
                  <Card className="h-full gap-0 py-0 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-sm">
                    <CardContent className="flex items-start gap-3 p-4">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted text-primary">
                        <svc.icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-tight group-hover:text-primary">{svc.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{svc.desc}</p>
                      </div>
                      <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-12">
            <WireframeCard
              title="My Tasks"
              subtitle="Open work assigned to you"
              className="xl:col-span-7"
              action={<Button size="sm" variant="outline" className="h-7 text-xs" asChild><Link href="/dashboard/student?view=milestones">View all</Link></Button>}
            >
              {openTasks.length === 0 ? (
                <EmptyState title="No open tasks" description="You're all caught up. New tasks from milestones will appear here." icon={CheckCircle2} compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {openTasks.slice(0, 5).map((t, idx) => (
                    <React.Fragment key={t.id}>
                      <Item size="sm">
                        <ItemMedia variant="icon"><Clock3 className="size-3.5 text-primary" /></ItemMedia>
                        <ItemContent>
                          <ItemTitle className="text-xs">{t.title}</ItemTitle>
                          <ItemDescription className="text-xs">{t.milestoneTitle} • {t.due_date ? formatDate(t.due_date) : "No due date"}</ItemDescription>
                        </ItemContent>
                        <ItemActions><StatusBadge status={t.status} /></ItemActions>
                      </Item>
                      {idx < Math.min(5, openTasks.length) - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>

            <WireframeCard
              title="My Group"
              subtitle="Team, leader and guide details"
              className="xl:col-span-5"
              action={<Button size="sm" variant="outline" className="h-7 text-xs" asChild><Link href="/dashboard/student?view=group">Manage</Link></Button>}
            >
              {!primaryGroup ? (
                <EmptyState title="Not in a group yet" description="Create a new team or join with a code." icon={Users} compact action={<Button size="sm" asChild><Link href="/dashboard/student?view=group">Create / Join Group</Link></Button>} />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Users className="size-4 text-primary" />
                      <span className="truncate">{primaryGroup.name}</span>
                    </div>
                    <Badge variant="outline" className="font-mono text-[11px]">{primaryGroup.join_code}</Badge>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border p-3">
                      <p className="text-[11px] text-muted-foreground">Project</p>
                      <p className="mt-1 line-clamp-2 text-xs font-medium">{primaryProject?.title ?? "No proposal yet"}</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-[11px] text-muted-foreground">Guide</p>
                      <p className="mt-1 text-xs font-medium">{guideName}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-muted-foreground">Members</p>
                    <div className="flex flex-wrap gap-1.5">
                      {primaryGroup.members.map((m) => (
                        <Badge key={m.id} variant={m.is_leader ? "default" : "secondary"} className="text-[11px]">
                          {m.first_name} {m.last_name}{m.is_leader ? " (Leader)" : ""}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </WireframeCard>
          </div>

          <div className="grid gap-4 xl:grid-cols-12">
            <WireframeCard
              title="Recent Submissions"
              subtitle="Your latest uploaded files and versions"
              className="xl:col-span-7"
              action={<Button size="sm" variant="outline" className="h-7 text-xs" asChild><Link href="/dashboard/student?view=uploads">{isGroupLeader ? "Upload" : "View all"}</Link></Button>}
            >
              {!isGroupLeader && (
                <Alert className="border-amber-500/30 bg-amber-500/5 py-2">
                  <Lock className="size-3.5 text-amber-600" />
                  <AlertTitle className="text-xs">Leader-only uploads</AlertTitle>
                  <AlertDescription className="text-xs text-muted-foreground">Only the group leader can submit files. You can still review versions here.</AlertDescription>
                </Alert>
              )}
              {submissions.length === 0 ? (
                <EmptyState title="No submissions yet" description="Upload your milestone deliverables to track versions." icon={FileUp} compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {submissions.slice(0, 4).map((s, idx) => (
                    <React.Fragment key={s.id}>
                      <Item size="sm">
                        <ItemMedia variant="icon"><FileUp className="size-3.5 text-primary" /></ItemMedia>
                        <ItemContent>
                          <ItemTitle className="text-xs">
                            <span className="truncate">{s.file_name}</span>
                            <Badge variant="outline" className="text-[10px]">v{s.version}</Badge>
                          </ItemTitle>
                          <ItemDescription className="text-xs">{formatDate(s.created_at)}</ItemDescription>
                        </ItemContent>
                        <ItemActions><StatusBadge status={s.status} /></ItemActions>
                      </Item>
                      {idx < Math.min(4, submissions.length) - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              )}
            </WireframeCard>

            <WireframeCard
              title="Feedback & Marks"
              subtitle="Latest guide comments and published results"
              className="xl:col-span-5"
              action={<Button size="sm" variant="link" className="h-6 px-0 text-xs" asChild><Link href="/dashboard/student?view=reviews">Full breakdown</Link></Button>}
            >
              {feedback.length === 0 && marks.length === 0 ? (
                <EmptyState title="No feedback or marks yet" description="Comments and grades will show up here once available." icon={MessageSquare} compact />
              ) : (
                <div className="space-y-3">
                  {feedback.length > 0 && (
                    <ItemGroup className="rounded-lg border">
                      {feedback.slice(0, 2).map((fb, idx) => (
                        <React.Fragment key={fb.id}>
                          <Item size="sm">
                            <ItemMedia variant="icon"><MessageSquare className="size-3.5 text-primary" /></ItemMedia>
                            <ItemContent>
                              <ItemTitle className="text-xs">{fb.author_name ?? "Guide"}</ItemTitle>
                              <ItemDescription className="text-xs line-clamp-2">{fb.message}</ItemDescription>
                            </ItemContent>
                          </Item>
                          {idx < Math.min(2, feedback.length) - 1 && <ItemSeparator />}
                        </React.Fragment>
                      ))}
                    </ItemGroup>
                  )}
                  {marks.slice(0, 1).map((m) => (
                    <div key={m.project_id} className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                      <div>
                        <p className="text-xs font-medium">Published Marks</p>
                        <p className="text-[11px] text-muted-foreground">{m.project_title ?? "Project"}</p>
                      </div>
                      {m.marks_visible && m.total_marks !== null && m.total_marks !== undefined ? (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">{m.total_marks}/100 {m.grade ? `(${m.grade})` : ""}</Badge>
                      ) : (
                        <Badge variant="secondary">Hidden until published</Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </WireframeCard>
          </div>
        </div>
      )}

      {activeView === "public-projects" && <PublicProjectsPanel />}

      {activeView === "group" && (
        <GroupsPanel groups={groups} mentors={[]} roles={roles} onRefresh={() => loadData(true)} />
      )}

      {activeView === "proposal" && (
        <StudentProposalForm onSubmitted={() => void loadData(true)} />
      )}

      {activeView === "milestones" && (
        <MilestonesTasksPanel milestones={milestones} projects={projects} members={primaryGroup?.members ?? []} mode="student" onRefresh={() => loadData(true)} />
      )}

      {activeView === "uploads" && (
        <SubmissionsPanel submissions={submissions} projects={projects} milestones={milestones} mode="student" isGroupLeader={isGroupLeader} onRefresh={() => loadData(true)} />
      )}

      {activeView === "feedback" && (
        <FeedbackMeetingsPanel feedback={feedback} meetings={meetings} projects={projects} mode="student" onRefresh={() => loadData(true)} />
      )}

      {activeView === "reviews" && (
        <div className="space-y-4">
          <ReviewsSchedulePanel reviews={reviews} projects={projects} mode="student" onRefresh={() => loadData(true)} />
          <MarksPipelinePanel marks={marks} mode="student" onRefresh={() => loadData(true)} />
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

