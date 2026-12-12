"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { BellRing, Plus, Search, Send } from "lucide-react";
import { toast } from "sonner";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import { GroupsPanel } from "@/components/dashboard/groups-panel";
import {
  DuplicateTopicPanel,
  MarksPipelinePanel,
  ReviewsSchedulePanel,
} from "@/components/dashboard/services/academic-workflow-panels";
import { AnnouncementsPanel } from "@/components/dashboard/services/announcements-panel";
import {
  apiFetch,
  workspaceApi,
  type AnnouncementDto,
  type GroupDto,
  type ProjectDto,
  type ProjectMarksDto,
  type ReviewDto,
  type UserDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getMenuConfigForPath } from "@/lib/role-menus";

const COORD_CFG = getMenuConfigForPath("/dashboard/coordinator", "COORDINATOR");

function CoordinatorDashboardInner() {
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "dashboard";
  const { data: session } = useSession();

  const [overview, setOverview] = useState<WorkspaceOverviewDto | null>(null);
  const [groups, setGroups] = useState<GroupDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [facultyUsers, setFacultyUsers] = useState<UserDto[]>([]);
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [marks, setMarks] = useState<ProjectMarksDto[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [dupQuery, setDupQuery] = useState("");
  const [dupMatches, setDupMatches] = useState<ProjectDto[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, grps, projs, fac, revs, mrks, anns] = await Promise.all([
        workspaceApi.overview(),
        apiFetch<GroupDto[]>("/groups?limit=100"),
        apiFetch<ProjectDto[]>("/projects?limit=100"),
        apiFetch<UserDto[]>("/admin/users?role=FACULTY&limit=100"),
        workspaceApi.listReviews(),
        workspaceApi.listMarks(),
        workspaceApi.listAnnouncements(),
      ]);
      setOverview(ov);
      setGroups(grps);
      setProjects(projs);
      setFacultyUsers(fac);
      setReviews(revs);
      setMarks(mrks);
      setAnnouncements(anns);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Coordinator dashboard."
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

  async function handleAssignGuide(groupId: string, facultyId: string) {
    if (!facultyId) return;
    setBusyId(groupId);
    try {
      await apiFetch(`/groups/${groupId}/guide`, {
        method: "POST",
        body: JSON.stringify({ faculty_id: facultyId, is_primary: true }),
      });
      toast.success("Guide assigned and sent to HOD for approval.");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to assign guide."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateGroupForStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setBusyId("create-grp");
    try {
      const grp = await apiFetch<GroupDto>("/groups", {
        method: "POST",
        body: JSON.stringify({
          name: newGroupName.trim(),
          department_id: overview?.department_id ?? null,
          batch_id: overview?.batch_id ?? null,
        }),
      });
      if (studentEmail.trim()) {
        await apiFetch(`/groups/${grp.id}/members`, {
          method: "POST",
          body: JSON.stringify({ email: studentEmail.trim() }),
        });
      }
      toast.success("Group created.");
      setCreateGroupOpen(false);
      setNewGroupName("");
      setStudentEmail("");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create group."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function runQuickDuplicateCheck(e: React.FormEvent) {
    e.preventDefault();
    if (dupQuery.trim().length < 3) {
      toast.error("Enter at least 3 characters.");
      return;
    }
    try {
      const found = await apiFetch<ProjectDto[]>(
        `/projects/duplicates?title=${encodeURIComponent(dupQuery.trim())}`
      );
      setDupMatches(found);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Duplicate scan failed."
      );
    }
  }

  async function handleQuickSendMarksToHod(projectId: string) {
    setBusyId(projectId);
    try {
      await workspaceApi.compileMarks(projectId);
      toast.success("Compiled marks sent to HOD.");
      await loadData(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to send marks to HOD."
      );
    } finally {
      setBusyId(null);
    }
  }

  if (loading && !overview) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="Could not load Coordinator Workspace"
        description={error}
        onRetry={() => loadData()}
      />
    );
  }

  const roles = session?.user?.roles ?? ["COORDINATOR"];

  return (
    <RolePageShell
      config={COORD_CFG}
      activeView={activeView}
      refreshing={refreshing}
      onRefresh={() => loadData(true)}
    >
      {activeView === "dashboard" && overview && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <WireframeCard
              title="Groups to approve"
              subtitle="new or changed"
              metric={overview.groups_to_approve_count}
            />
            <WireframeCard
              title="Without a guide"
              subtitle="need allocation"
              metric={overview.groups_without_guide_count}
            />
            <WireframeCard
              title="Upcoming reviews"
              subtitle="next rounds"
              metric={overview.upcoming_reviews_count}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Groups and guide allocation"
              subtitle="Assign a faculty guide and send to HOD for approval"
              highlighted
              className="lg:col-span-7"
              action={
                <Dialog
                  open={createGroupOpen}
                  onOpenChange={setCreateGroupOpen}
                >
                  <DialogTrigger asChild>
                    <Button size="sm" className="h-7 text-xs">
                      <Plus className="mr-1 size-3.5" /> Create Group
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create Group for Student</DialogTitle>
                      <DialogDescription>
                        Create a batch group and optionally enroll its student
                        member.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateGroupForStudent}>
                      <FieldGroup className="gap-4">
                        <Field>
                          <FieldLabel htmlFor="coord-grp-name">
                            Group Name
                          </FieldLabel>
                          <Input
                            id="coord-grp-name"
                            value={newGroupName}
                            onChange={(e) => setNewGroupName(e.target.value)}
                            required
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="coord-stu-email">
                            Student Email (optional)
                          </FieldLabel>
                          <Input
                            id="coord-stu-email"
                            type="email"
                            value={studentEmail}
                            onChange={(e) => setStudentEmail(e.target.value)}
                            placeholder="student@projecthub.edu"
                          />
                        </Field>
                        <DialogFooter>
                          <Button type="submit" disabled={busyId === "create-grp"}>
                            {busyId === "create-grp" && (
                              <Spinner className="mr-1.5 size-3.5" />
                            )}
                            Create
                          </Button>
                        </DialogFooter>
                      </FieldGroup>
                    </form>
                  </DialogContent>
                </Dialog>
              }
            >
              {groups.length === 0 ? (
                <EmptyState title="No groups found in batch" compact />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Group &amp; Members</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Assign Guide (Send to HOD)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {groups.slice(0, 5).map((g) => {
                      const primaryGuide =
                        g.guide_allocations?.find((a) => a.is_primary) ??
                        g.guide_allocations?.[0];
                      return (
                        <TableRow key={g.id}>
                          <TableCell>
                            <div className="text-xs font-medium">{g.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {g.members
                                .map(
                                  (m) =>
                                    `${m.first_name}${m.is_leader ? " (Leader)" : ""}`
                                )
                                .join(", ") || "No members yet"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={g.status} />
                          </TableCell>
                          <TableCell>
                            <Autocomplete
                              size="sm"
                              className="h-7 w-44 text-xs"
                              placeholder="Assign faculty..."
                              searchPlaceholder="Search faculty..."
                              value={primaryGuide?.faculty_id ?? ""}
                              disabled={busyId === g.id}
                              options={facultyUsers.map((f) => ({
                                value: f.id,
                                label: f.full_name,
                              }))}
                              onValueChange={(fid) =>
                                void handleAssignGuide(g.id, fid)
                              }
                            />
                            {primaryGuide && (
                              <span className="mt-1 block text-xs text-muted-foreground">
                                {primaryGuide.approved_by_hod
                                  ? "Approved by HOD"
                                  : "Sent to HOD"}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </WireframeCard>

            <WireframeCard
              title="Duplicate check"
              subtitle="New topics compared with existing ones, similar ones flagged"
              className="lg:col-span-5"
              action={
                <Button
                  size="sm"
                  variant="link"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/coordinator?view=topics">
                    Full scan
                  </Link>
                </Button>
              }
            >
              <form onSubmit={runQuickDuplicateCheck}>
                <InputGroup className="h-8">
                  <InputGroupAddon>
                    <Search />
                  </InputGroupAddon>
                  <InputGroupInput
                    value={dupQuery}
                    onChange={(e) => setDupQuery(e.target.value)}
                    placeholder="Check topic title..."
                    className="text-xs"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton type="submit" variant="default" size="xs">
                      Check
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </form>
              {dupMatches !== null && (
                <div className="space-y-1.5">
                  {dupMatches.length === 0 ? (
                    <p className="text-xs text-emerald-600">
                      No similar topics found.
                    </p>
                  ) : (
                    dupMatches.slice(0, 3).map((m) => (
                      <div
                        key={m.id}
                        className="rounded border border-amber-500/40 bg-amber-500/5 px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-medium">{m.title}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </WireframeCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <WireframeCard
              title="Review scheduler"
              subtitle="Calendar of review rounds, panels, rooms · Create or change a slot, notify groups"
              className="lg:col-span-7"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  asChild
                >
                  <Link href="/dashboard/coordinator?view=reviews">
                    Open Scheduler
                  </Link>
                </Button>
              }
            >
              {reviews.length === 0 ? (
                <EmptyState title="No review rounds created yet" compact />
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
                            Room {rv.room ?? "TBA"} ·{" "}
                            {rv.scheduled_at
                              ? new Date(rv.scheduled_at).toLocaleDateString()
                              : "TBA"}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() =>
                              workspaceApi
                                .notifyReview(rv.id)
                                .then((r) =>
                                  toast.success(
                                    `Notified ${r.notified} student(s).`
                                  )
                                )
                            }
                          >
                            <BellRing className="mr-1 size-3.5" /> Notify Groups
                          </Button>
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
              title="Marks compilation"
              subtitle="Faculty marks per group, missing ones, send to HOD"
              className="lg:col-span-5"
              action={
                <Button
                  size="sm"
                  variant="link"
                  className="h-6 px-0 text-xs"
                  asChild
                >
                  <Link href="/dashboard/coordinator?view=marks">
                    Open Matrix
                  </Link>
                </Button>
              }
            >
              {marks.length === 0 ? (
                <EmptyState title="No marks records yet" compact />
              ) : (
                <ItemGroup className="rounded-lg border">
                  {marks.slice(0, 3).map((m, idx) => (
                    <React.Fragment key={m.project_id}>
                      <Item size="sm">
                        <ItemContent>
                          <ItemTitle className="truncate text-xs">
                            {m.group_name}
                          </ItemTitle>
                          <ItemDescription className="text-xs">
                            {m.total_marks !== null &&
                            m.total_marks !== undefined
                              ? `${m.total_marks}/100 (${m.grade})`
                              : "Missing faculty marks"}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          {m.total_marks !== null &&
                          !m.submitted_to_hod &&
                          !m.locked_by_hod ? (
                            <Button
                              size="sm"
                              className="h-7 shrink-0 text-xs"
                              disabled={busyId === m.project_id}
                              onClick={() =>
                                handleQuickSendMarksToHod(m.project_id)
                              }
                            >
                              <Send className="mr-1 size-3.5" /> Send to HOD
                            </Button>
                          ) : (
                            <Badge
                              variant="secondary"
                              className="shrink-0 text-xs"
                            >
                              {m.locked_by_hod
                                ? "Locked"
                                : m.submitted_to_hod
                                  ? "At HOD"
                                  : "Pending"}
                            </Badge>
                          )}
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

      {(activeView === "groups" || activeView === "guide-allocation") && (
        <GroupsPanel
          groups={groups}
          mentors={facultyUsers}
          roles={roles}
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "topics" && <DuplicateTopicPanel projects={projects} />}

      {activeView === "reviews" && (
        <ReviewsSchedulePanel
          reviews={reviews}
          projects={projects}
          mode="coordinator"
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "marks" && (
        <MarksPipelinePanel
          marks={marks}
          mode="coordinator"
          onRefresh={() => loadData(true)}
        />
      )}

      {activeView === "announcements" && (
        <AnnouncementsPanel
          announcements={announcements}
          canPost
          departmentId={overview?.department_id}
          batchId={overview?.batch_id}
          onRefresh={() => loadData(true)}
        />
      )}
    </RolePageShell>
  );
}

export default function CoordinatorDashboardPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <CoordinatorDashboardInner />
    </Suspense>
  );
}
