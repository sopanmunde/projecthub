"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Copy, MoreVertical, Plus, Star, Users } from "lucide-react";
import { toast } from "sonner";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmationDialog } from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";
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
  const [starredIds, setStarredIds] = useState<Record<string, boolean>>({});

  function toggleStar(groupId: string) {
    setStarredIds((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  }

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
    <div className="space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <Users className="size-4 text-primary" />
          Student Project Groups
        </h3>
        <p className="text-xs text-muted-foreground">
          {isStudent
            ? "Collaborate inside your assigned project group (up to 4 members)"
            : "Monitor student teams, group sizes, join codes, and faculty mentor assignments"}
        </p>
      </div>

      <Card className="shadow-xs">
        <CardContent className="space-y-4 pt-5">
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

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => {
            const guideSummary = group.guide_allocations?.length
              ? group.guide_allocations
                  .map(
                    (a) =>
                      `${a.faculty_name ?? a.faculty_id}${
                        a.approved_by_hod ? " (Approved)" : " (Pending)"
                      }`
                  )
                  .join(", ")
              : "No guide assigned";

            const descriptionText =
              group.description?.trim() ||
              `${group.department_name ?? (group.department_id ? "Department Scoped" : "Cross-Department")} · ${group.class_name ?? "Project Team"}${group.semester ? ` (${group.semester})` : ""} · Guide: ${guideSummary} · Code: ${group.join_code}`;

            const visibleMembers = group.members.slice(0, 3);
            const extraMembers = Math.max(0, group.members.length - 3);
            const isStarred = Boolean(starredIds[group.id]);
            const hasWorkflowActions =
              canAssignMentor ||
              (canApproveGuide &&
                Boolean(group.guide_allocations?.some((a) => !a.approved_by_hod))) ||
              (canApproveGroup && group.status === "DRAFT");

            return (
              <div
                key={group.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-primary/40"
              >
                {/* Header Row: Circular Icon + Group Name + Star + 3-Dot Menu */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <SquircleIcon icon={Users} tone="blue" size="sm" />
                      <h4 className="truncate text-sm font-semibold text-foreground">
                        {group.name}
                      </h4>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-foreground"
                        aria-label={isStarred ? "Unstar group" : "Star group"}
                        onClick={() => toggleStar(group.id)}
                      >
                        <Star
                          className={`size-4 ${
                            isStarred ? "fill-amber-400 text-amber-400" : ""
                          }`}
                        />
                      </Button>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-foreground"
                            aria-label="Group actions"
                          >
                            <MoreVertical className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => copyJoinCode(group.join_code)}
                          >
                            <Copy className="mr-2 size-3.5" />
                            Copy Join Code ({group.join_code})
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                    {descriptionText}
                  </p>
                </div>

                {/* Footer Row: Stacked Member Avatars + Pill Tags */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center -space-x-2">
                      {visibleMembers.map((member) => {
                        const initials =
                          `${member.first_name?.[0] ?? ""}${member.last_name?.[0] ?? ""}`.toUpperCase() ||
                          "ST";
                        return (
                          <HoverCard key={member.id}>
                            <HoverCardTrigger asChild>
                              <button
                                type="button"
                                className={`inline-flex size-7 items-center justify-center rounded-full border-2 border-card text-[10px] font-semibold transition-transform hover:z-10 hover:scale-105 ${
                                  member.is_leader
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-muted text-foreground"
                                }`}
                                aria-label={`${member.first_name} ${member.last_name}`}
                              >
                                {initials}
                              </button>
                            </HoverCardTrigger>
                            <HoverCardContent className="w-64 space-y-1 text-xs">
                              <p className="font-semibold">
                                {member.first_name} {member.last_name}
                                {member.is_leader ? " · Leader" : ""}
                              </p>
                              <p className="text-muted-foreground">
                                {member.email}
                              </p>
                              <p className="text-muted-foreground">
                                Roll: {member.roll_no} · {member.contact}
                              </p>
                            </HoverCardContent>
                          </HoverCard>
                        );
                      })}
                      {extraMembers > 0 && (
                        <span className="inline-flex size-7 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-muted-foreground">
                          +{extraMembers}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span className="rounded-md border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {group.members.length}/{group.max_members} Members
                      </span>
                      <span className="rounded-md border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {group.status.replaceAll("_", " ")}
                      </span>
                    </div>
                  </div>

                  {/* Coordinator / HOD Controls when authorized */}
                  {hasWorkflowActions && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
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
                  )}
                </div>
              </div>
            );
          })}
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
    </div>
  );
}
