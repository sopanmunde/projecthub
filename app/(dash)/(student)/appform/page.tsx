"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, Loader2, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { PlagiarismCheckAndAbstractImproverOutput } from "@/ai/flows/plagiarism-check-and-abstract-improver";
import { GroupManagement } from "@/components/appform/cards/group-management";
import { ProjectManagement } from "@/components/appform/cards/project-management";
import { SubmissionSection } from "@/components/appform/cards/submission-section";
import { WorksheetVerification } from "@/components/appform/cards/worksheet-verification";
import type { MemberFormValues } from "@/components/appform/forms/add-member-form";
import type { ProjectFormValues } from "@/components/appform/forms/add-project-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { apiFetch, type GroupDto } from "@/lib/backend-client";
import type { Member, Project } from "@/types";

export default function AppFormPage() {
  const { update } = useSession();
  const [group, setGroup] = useState<GroupDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createGroupName, setCreateGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [groupActionBusy, setGroupActionBusy] = useState(false);

  const loadGroup = useCallback(async () => {
    setError(null);
    try {
      const groups = await apiFetch<GroupDto[]>("/groups");
      setGroup(groups[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load group workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGroup();
  }, [loadGroup]);

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!createGroupName.trim()) return;
    setGroupActionBusy(true);
    try {
      const created = await apiFetch<GroupDto>("/groups", {
        method: "POST",
        body: JSON.stringify({ name: createGroupName.trim() }),
      });
      await update({ groupId: created.id, groupName: created.name });
      toast.success(`Group "${created.name}" created.`);
      setCreateGroupName("");
      await loadGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create group.");
    } finally {
      setGroupActionBusy(false);
    }
  }

  async function handleJoinGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setGroupActionBusy(true);
    try {
      const joined = await apiFetch<GroupDto>("/groups/join", {
        method: "POST",
        body: JSON.stringify({ join_code: joinCode.trim().toUpperCase() }),
      });
      await update({ groupId: joined.id, groupName: joined.name });
      toast.success(`Joined group "${joined.name}".`);
      setJoinCode("");
      await loadGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to join group.");
    } finally {
      setGroupActionBusy(false);
    }
  }

  async function handleWorksheetChange(patch: {
    academicYear?: string;
    yearOfStudy?: string;
    phase?: string;
  }) {
    if (!group) return;
    try {
      await apiFetch(`/groups/${group.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          academic_year: patch.academicYear,
          year_of_study: patch.yearOfStudy,
          phase: patch.phase,
        }),
      });
      toast.success("Academic details saved.");
      await loadGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save academic settings.");
    }
  }

  async function handleGroupUpdate(patch: { name?: string; maxMembers?: number }) {
    if (!group) return;
    await apiFetch(`/groups/${group.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: patch.name,
        max_members: patch.maxMembers,
      }),
    });
    await loadGroup();
  }

  async function handleAddMember(data: MemberFormValues) {
    if (!group) return;
    await apiFetch(`/groups/${group.id}/members`, {
      method: "POST",
      body: JSON.stringify({
        first_name: data.firstName,
        last_name: data.lastName,
        roll_no: data.rollNo,
        email: data.email,
        contact: data.contact,
      }),
    });
    await loadGroup();
  }

  async function handleUpdateMember(id: string, data: MemberFormValues) {
    if (!group) return;
    await apiFetch(`/groups/${group.id}/members/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        first_name: data.firstName,
        last_name: data.lastName,
        roll_no: data.rollNo,
        email: data.email,
        contact: data.contact,
      }),
    });
    await loadGroup();
  }

  async function handleRemoveMember(id: string) {
    if (!group) return;
    await apiFetch(`/groups/${group.id}/members/${id}`, {
      method: "DELETE",
    });
    await loadGroup();
  }

  async function handleAddProject(
    data: ProjectFormValues &
      Partial<PlagiarismCheckAndAbstractImproverOutput> & { uploadedFileName?: string | null }
  ) {
    if (!group) return;
    await apiFetch("/projects", {
      method: "POST",
      body: JSON.stringify({
        group_id: group.id,
        title: data.title,
        abstract: data.abstract,
        originality_report: data.originalityReport ?? null,
        improved_abstract: data.improvedAbstract ?? null,
        uploaded_file_name: data.uploadedFileName ?? null,
      }),
    });
    await loadGroup();
  }

  async function handleUpdateProject(id: string, data: Omit<Project, "id">) {
    await apiFetch(`/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: data.title,
        abstract: data.abstract,
        originality_report: data.originalityReport ?? null,
        improved_abstract: data.improvedAbstract ?? null,
        uploaded_file_name: data.uploadedFileName ?? null,
      }),
    });
    await loadGroup();
  }

  async function handleRemoveProject(id: string) {
    await apiFetch(`/projects/${id}`, {
      method: "DELETE",
    });
    await loadGroup();
  }

  async function handleSubmitAll() {
    if (!group) return;
    const submittable = group.projects.filter(
      (p) => p.status === "DRAFT" || p.status === "REVISION_REQUESTED"
    );
    await Promise.all(
      submittable.map((proj) => apiFetch(`/projects/${proj.id}/submit`, { method: "POST" }))
    );
    await loadGroup();
  }

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" />
        <AlertTitle>Unable to load submission workspace</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!group) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 py-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <ShieldCheck className="size-6 text-primary" />
              Set Up Your Student Group First
            </CardTitle>
            <CardDescription>
              ProjectHub organizes student ideas inside groups (1–4 members). Create a new group
              or join an existing team with a join code.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <form onSubmit={handleCreateGroup} className="space-y-3 rounded-lg border p-4">
              <Label htmlFor="create-group-name">New Group Name</Label>
              <Input
                id="create-group-name"
                placeholder="e.g. Alpha Neural Builders"
                value={createGroupName}
                onChange={(e) => setCreateGroupName(e.target.value)}
                required
              />
              <Button type="submit" disabled={groupActionBusy}>
                {groupActionBusy ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 size-4" />
                )}
                Create Group
              </Button>
            </form>

            <form onSubmit={handleJoinGroup} className="space-y-3 rounded-lg border p-4">
              <Label htmlFor="join-group-code">Join Code</Label>
              <Input
                id="join-group-code"
                placeholder="e.g. GRP-ALPHA1"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                required
              />
              <Button type="submit" variant="outline" disabled={groupActionBusy}>
                Join Existing Group
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  const membersList: Member[] = group.members.map((m) => ({
    id: m.id,
    firstName: m.first_name,
    lastName: m.last_name,
    rollNo: m.roll_no,
    email: m.email,
    contact: m.contact,
    isLeader: m.is_leader,
  }));

  const projectsList: Project[] = group.projects.map((p) => ({
    id: p.id,
    title: p.title,
    abstract: p.abstract,
    originalityReport: undefined,
    improvedAbstract: undefined,
    uploadedFileName: undefined,
    status: p.status as unknown as Project["status"],
    reviewNotes: undefined,
  }));

  const allProjectsHaveFiles =
    projectsList.length > 0 && projectsList.every((p) => Boolean(p.uploadedFileName));
  const pendingSubmitCount = group.projects.filter(
    (p) => p.status === "DRAFT" || p.status === "REVISION_REQUESTED"
  ).length;

  return (
    <div className="mx-auto w-full max-w-5xl py-2">
      <Card className="shadow-xs transition-all hover:border-primary/60">
        <CardHeader className="p-6">
          <div className="flex items-center space-x-3">
            <ShieldCheck className="h-8 w-8 text-primary" />
            <div>
              <CardTitle className="text-2xl font-bold">Project Idea Submission</CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Synced directly to PostgreSQL for group <strong>{group.name}</strong>.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 p-6">
          <WorksheetVerification
            academicYear={"2025-2026"}
            yearOfStudy={"Final Year"}
            phase={"Phase I"}
            onChange={handleWorksheetChange}
          />
          <Separator />
          <GroupManagement
            groupName={group.name}
            joinCode={group.join_code}
            maxMembers={group.max_members}
            members={membersList}
            onGroupUpdate={handleGroupUpdate}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
            onRemoveMember={handleRemoveMember}
          />
          <Separator />
          <ProjectManagement
            projects={projectsList}
            onAddProject={handleAddProject}
            onUpdateProject={handleUpdateProject}
            onRemoveProject={handleRemoveProject}
          />
          <Separator />
          <SubmissionSection
            hasMembers={membersList.length > 0}
            hasProjects={projectsList.length > 0}
            allProjectsHaveFiles={allProjectsHaveFiles}
            pendingSubmitCount={pendingSubmitCount}
            onSubmitAll={handleSubmitAll}
          />
        </CardContent>
      </Card>
    </div>
  );
}
