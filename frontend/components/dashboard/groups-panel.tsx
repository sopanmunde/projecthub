"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Copy, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmationDialog } from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { apiFetch, type GroupDto, type UserDto } from "@/lib/backend-client";
import { hasAnyRole, type UserRole } from "@/lib/rbac";

interface GroupsPanelProps {
  groups: GroupDto[];
  mentors: UserDto[];
  roles: UserRole[];
  onRefresh: () => void | Promise<void>;
}

export function GroupsPanel({
  groups,
  mentors,
  roles,
  onRefresh,
}: GroupsPanelProps) {
  const { update } = useSession();
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busyGroupAction, setBusyGroupAction] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<GroupDto | null>(null);

  const isStudent = hasAnyRole(roles, ["STUDENT"]);
  const canAssignMentor = hasAnyRole(roles, ["COORDINATOR"]);
  const canApproveGuide = hasAnyRole(roles, ["HOD"]);
  const canApproveGroup = hasAnyRole(roles, ["HOD"]);

  async function handleAssignMentor(groupId: string, mentorValue: string) {
    if (!mentorValue || mentorValue === "UNASSIGNED") return;
    setAssigningId(groupId);
    try {
      await apiFetch(`/groups/${groupId}/guide`, {
        method: "POST",
        body: JSON.stringify({ faculty_id: mentorValue, is_primary: true }),
      });
      toast.success("Guide assigned (pending HOD approval).");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to assign guide."
      );
    } finally {
      setAssigningId(null);
    }
  }

  async function handleApproveGuide(groupId: string, allocationId: string) {
    setAssigningId(groupId);
    try {
      await apiFetch(`/groups/${groupId}/guide/${allocationId}/approve`, {
        method: "POST",
      });
      toast.success("Guide allocation approved.");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to approve guide."
      );
    } finally {
      setAssigningId(null);
    }
  }

  async function handleGroupDecision(
    groupId: string,
    action: "approve" | "reject"
  ) {
    setAssigningId(groupId);
    try {
      await apiFetch(`/groups/${groupId}/${action}`, { method: "POST" });
      toast.success(action === "approve" ? "Group approved." : "Group rejected.");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : `Failed to ${action} group.`
      );
    } finally {
      setAssigningId(null);
    }
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setBusyGroupAction(true);
    try {
      const created = await apiFetch<GroupDto>("/groups", {
        method: "POST",
        body: JSON.stringify({ name: newGroupName.trim() }),
      });
      if (isStudent) {
        await update({ groupId: created.id, groupName: created.name });
      }
      toast.success(`Created group "${created.name}".`);
      setNewGroupName("");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to create group."
      );
    } finally {
      setBusyGroupAction(false);
    }
  }

  async function handleJoinGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusyGroupAction(true);
    try {
      const joined = await apiFetch<GroupDto>("/groups/join", {
        method: "POST",
        body: JSON.stringify({ join_code: joinCode.trim().toUpperCase() }),
      });
      if (isStudent) {
        await update({ groupId: joined.id, groupName: joined.name });
      }
      toast.success(`Joined group "${joined.name}".`);
      setJoinCode("");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to join group."
      );
    } finally {
      setBusyGroupAction(false);
    }
  }

  function copyJoinCode(code: string) {
    navigator.clipboard.writeText(code);
    toast.success(`Copied join code ${code}`);
  }

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Users className="size-4 text-primary" />
          Student Project Groups
        </CardTitle>
        <CardDescription>
          {isStudent
            ? "Collaborate inside your assigned project group (up to 4 members)"
            : "Monitor student teams, group sizes, join codes, and faculty mentor assignments"}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {isStudent && groups.length === 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <form
              onSubmit={handleCreateGroup}
              className="rounded-lg border p-4"
            >
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel htmlFor="quick-create-group">
                    Create a New Group
                  </FieldLabel>
                  <Input
                    id="quick-create-group"
                    placeholder="e.g. Quantum Builders"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    required
                  />
                </Field>
                <Button type="submit" size="sm" disabled={busyGroupAction}>
                  {busyGroupAction ? (
                    <Spinner className="mr-1.5 size-4" />
                  ) : (
                    <Plus className="mr-1.5 size-4" />
                  )}
                  Create Group
                </Button>
              </FieldGroup>
            </form>

            <form onSubmit={handleJoinGroup} className="rounded-lg border p-4">
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel htmlFor="quick-join-code">
                    Join Existing Group
                  </FieldLabel>
                  <Input
                    id="quick-join-code"
                    placeholder="Enter join code (e.g. GRP-ALPHA1)"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    required
                  />
                </Field>
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={busyGroupAction}
                >
                  Join Group
                </Button>
              </FieldGroup>
            </form>
          </div>
        )}

        {groups.length === 0 && !isStudent && (
          <EmptyState
            title="No student groups visible"
            description="No student groups are currently registered in your account scope."
            icon={Users}
            compact
          />
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <div
              key={group.id}
              className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/50"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-semibold">{group.name}</h4>
                      <StatusBadge status={group.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {group.department_id ? "Department scoped" : "Global scope"}
                    </p>
                  </div>

                  <InputGroup className="h-7 w-auto">
                    <InputGroupInput
                      readOnly
                      value={group.join_code}
                      className="h-7 w-24 font-mono text-xs"
                      aria-label="Group join code"
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-xs"
                        aria-label={`Copy join code ${group.join_code}`}
                        onClick={() => copyJoinCode(group.join_code)}
                      >
                        <Copy className="size-3" />
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {group.members.map((member) => (
                    <HoverCard key={member.id}>
                      <HoverCardTrigger asChild>
                        <Badge
                          variant={member.is_leader ? "default" : "secondary"}
                          className="cursor-default text-xs"
                        >
                          {member.first_name} {member.last_name} ({member.roll_no})
                          {member.is_leader ? " · Leader" : ""}
                        </Badge>
                      </HoverCardTrigger>
                      <HoverCardContent className="w-64 space-y-1 text-xs">
                        <p className="font-semibold">
                          {member.first_name} {member.last_name}
                        </p>
                        <p className="text-muted-foreground">{member.email}</p>
                        <p className="text-muted-foreground">
                          Roll: {member.roll_no} · {member.contact}
                        </p>
                      </HoverCardContent>
                    </HoverCard>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                <span className="text-muted-foreground">
                  {group.members.length} / {group.max_members} members ·{" "}
                  {group.projects.length} proposals
                </span>

                <div className="space-y-2">
                  <div className="text-xs text-muted-foreground">
                    {group.guide_allocations?.length
                      ? group.guide_allocations
                          .map(
                            (a) =>
                              `${a.faculty_name ?? a.faculty_id}${
                                a.approved_by_hod
                                  ? " (HOD approved)"
                                  : " (pending HOD)"
                              }`
                          )
                          .join(", ")
                      : "No guide assigned"}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canAssignMentor && (
                      <Autocomplete
                        size="sm"
                        className="h-8 w-48 text-xs"
                        placeholder="Assign guide..."
                        searchPlaceholder="Search mentor..."
                        disabled={assigningId === group.id}
                        value=""
                        options={mentors.map((mentor) => ({
                          value: mentor.id,
                          label: mentor.full_name,
                        }))}
                        onValueChange={(val) =>
                          void handleAssignMentor(group.id, val)
                        }
                      />
                    )}
                    {canApproveGuide &&
                      group.guide_allocations
                        ?.filter((a) => !a.approved_by_hod)
                        .map((a) => (
                          <Button
                            key={a.id}
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            disabled={assigningId === group.id}
                            onClick={() => handleApproveGuide(group.id, a.id)}
                          >
                            Approve guide
                          </Button>
                        ))}
                    {canApproveGroup && group.status === "DRAFT" && (
                      <ButtonGroup>
                        <Button
                          size="sm"
                          className="h-7 text-xs"
                          disabled={assigningId === group.id}
                          onClick={() =>
                            handleGroupDecision(group.id, "approve")
                          }
                        >
                          Approve group
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-7 text-xs"
                          disabled={assigningId === group.id}
                          onClick={() => setRejectTarget(group)}
                        >
                          Reject
                        </Button>
                      </ButtonGroup>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>

      <ConfirmationDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title="Reject Student Group?"
        description={`Rejecting "${rejectTarget?.name}" prevents proposal submission until students revise or recreate the group.`}
        confirmLabel="Reject Group"
        destructive
        loading={Boolean(assigningId)}
        onConfirm={async () => {
          if (rejectTarget) {
            await handleGroupDecision(rejectTarget.id, "reject");
          }
        }}
      />
    </Card>
  );
}
