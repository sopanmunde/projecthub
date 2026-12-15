"use client";

import * as React from "react";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { BookOpenCheck, CalendarClock, Plus, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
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
import { Spinner } from "@/components/ui/spinner";
import { AdmincnOverviewGrid } from "@/components/dashboard/shared/admincn-overview-grid";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { RolePageShell } from "@/components/dashboard/shared/role-page-shell";
import { buildAdmincnOverviewProps } from "@/lib/admincn-metrics";
import { CoordinatorGroupsPanel } from "@/components/dashboard/coordinator-groups-panel";
import { CoordinatorSettingsPanel } from "@/components/dashboard/coordinator-settings-panel";
import { GroupsPanel } from "@/components/dashboard/groups-panel";
import {
  DuplicateTopicPanel,
  MarksPipelinePanel,
  ReviewsSchedulePanel,
} from "@/components/dashboard/services/academic-workflow-panels";
import { AnnouncementsPanel } from "@/components/dashboard/services/announcements-panel";
import { PrincipalQueriesPanel } from "@/components/dashboard/services/principal-queries-panel";
import {
  apiFetch,
  registrationApi,
  workspaceApi,
  type AnnouncementDto,
  type FacultyGuideDto,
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
  const [facultyGuides, setFacultyGuides] = useState<FacultyGuideDto[]>([]);
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [marks, setMarks] = useState<ProjectMarksDto[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, grps, projs, fac, guides, revs, mrks, anns] = await Promise.all([
        workspaceApi.overview(),
        apiFetch<GroupDto[]>("/groups?limit=100"),
        apiFetch<ProjectDto[]>("/projects?limit=100"),
        apiFetch<UserDto[]>("/admin/users?role=FACULTY&limit=100"),
        registrationApi.listFacultyGuides().catch(() => [] as FacultyGuideDto[]),
        workspaceApi.listReviews(),
        workspaceApi.listMarks(),
        workspaceApi.listAnnouncements(),
      ]);
      setOverview(ov);
      setGroups(grps);
      setProjects(projs);
      setFacultyUsers(fac);
      setFacultyGuides(guides);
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
        <div className="space-y-6">
          <AdmincnOverviewGrid
            {...buildAdmincnOverviewProps({
              roleLabel: "Coordinator",
              overview,
              groups,
              projects,
              marks,
              reviews,
            })}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight">Groups, Proposals &amp; Guide Allocation</h2>
            <Dialog open={createGroupOpen} onOpenChange={setCreateGroupOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-1.5 size-4" /> Create Group
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Group for Student</DialogTitle>
                  <DialogDescription>
                    Create a batch group and optionally enroll its student member.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateGroupForStudent}>
                  <FieldGroup className="gap-4">
                    <Field>
                      <FieldLabel htmlFor="coord-grp-name">Group Name</FieldLabel>
                      <Input id="coord-grp-name" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} required />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="coord-stu-email">Student Email (optional)</FieldLabel>
                      <Input id="coord-stu-email" type="email" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} placeholder="student@prakalp.edu" />
                    </Field>
                    <DialogFooter>
                      <Button type="submit" disabled={busyId === "create-grp"}>
                        {busyId === "create-grp" && <Spinner className="mr-1.5 size-3.5" />}
                        Create
                      </Button>
                    </DialogFooter>
                  </FieldGroup>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <CoordinatorGroupsPanel
            groups={groups}
            facultyGuides={facultyGuides}
            onRefresh={() => loadData(true)}
          />
        </div>
      )}

      {(activeView === "groups" || activeView === "guide-allocation") && (
        <div className="space-y-4">
          <CoordinatorGroupsPanel
            groups={groups}
            facultyGuides={facultyGuides}
            onRefresh={() => loadData(true)}
          />
          <GroupsPanel
            groups={groups}
            mentors={facultyUsers}
            roles={roles}
            onRefresh={() => loadData(true)}
          />
        </div>
      )}

      {activeView === "settings" && <CoordinatorSettingsPanel />}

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
        <div className="space-y-6">
          <PrincipalQueriesPanel />
          <AnnouncementsPanel
            announcements={announcements}
            canPost
            departmentId={overview?.department_id}
            batchId={overview?.batch_id}
            onRefresh={() => loadData(true)}
          />
        </div>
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
