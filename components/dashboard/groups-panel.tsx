"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Copy, Loader2, Plus, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch, type GroupDto, type UserDto } from "@/lib/backend-client";
import type { UserRole } from "@/lib/rbac";

interface GroupsPanelProps {
  groups: GroupDto[];
  mentors: UserDto[];
  role: UserRole;
  onRefresh: () => void | Promise<void>;
}

export function GroupsPanel({ groups, mentors, role, onRefresh }: GroupsPanelProps) {
  const { update } = useSession();
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busyGroupAction, setBusyGroupAction] = useState(false);

  const canAssignMentor = role === "ADMIN" || role === "PRINCIPAL" || role === "HOD" || role === "COORDINATOR";
  const canManage = role === "ADMIN" || role === "HOD";

  async function handleAssignMentor(groupId: string, mentorValue: string) {
    if (mentorValue === "UNASSIGNED") return;
    setAssigningId(groupId);
    try {
      await apiFetch(`/groups/${groupId}/guide`, {
        method: "POST",
        body: JSON.stringify({ faculty_id: mentorValue, is_primary: true }),
      });
      toast.success("Guide assigned (pending HOD approval).");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to assign guide.");
    } finally {
      setAssigningId(null);
    }
  }

  async function handleApproveGuide(groupId: string, allocationId: string) {
    setAssigningId(groupId);
    try {
      await apiFetch(`/groups/${groupId}/guide/${allocationId}/approve`, { method: "POST" });
      toast.success("Guide allocation approved.");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to approve guide.");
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
      await update({ groupId: created.id, groupName: created.name });
      toast.success(`Created group "${created.name}".`);
      setNewGroupName("");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create group.");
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
      await update({ groupId: joined.id, groupName: joined.name });
      toast.success(`Joined group "${joined.name}".`);
      setJoinCode("");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to join group.");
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
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Users className="size-4 text-primary" />
          Student Project Groups
        </CardTitle>
        <CardDescription>
          {role === "STUDENT"
            ? "Collaborate inside your assigned project group (up to 4 members)"
            : "Monitor student teams, group sizes, join codes, and faculty mentor assignments"}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {role === "STUDENT" && groups.length === 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <form onSubmit={handleCreateGroup} className="space-y-3 rounded-lg border p-4">
              <Label htmlFor="quick-create-group">Create a New Group</Label>
              <Input
                id="quick-create-group"
                placeholder="e.g. Quantum Builders"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                required
              />
              <Button type="submit" size="sm" disabled={busyGroupAction}>
                {busyGroupAction ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 size-4" />
                )}
                Create Group
              </Button>
            </form>

            <form onSubmit={handleJoinGroup} className="space-y-3 rounded-lg border p-4">
              <Label htmlFor="quick-join-code">Join Existing Group</Label>
              <Input
                id="quick-join-code"
                placeholder="Enter join code (e.g. GRP-ALPHA1)"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                required
              />
              <Button type="submit" size="sm" variant="outline" disabled={busyGroupAction}>
                Join Group
              </Button>
            </form>
          </div>
        )}

        {groups.length === 0 && role !== "STUDENT" && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No student groups are currently visible for your account.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <div
              key={group.id}
              className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/50"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-base">{group.name}</h4>
                    <p className="text-xs text-muted-foreground">
                      {group.department_id ? "Dept scoped" : "No department"} • {group.status}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 font-mono text-xs"
                    onClick={() => copyJoinCode(group.join_code)}
                  >
                    {group.join_code}
                    <Copy className="ml-1.5 size-3" />
                  </Button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {group.members.map((member) => (
                    <Badge
                      key={member.id}
                      variant={member.is_leader ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {member.first_name} {member.last_name} ({member.roll_no})
                      {member.is_leader ? " · Leader" : ""}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                <span className="text-muted-foreground">
                  {group.members.length} / {group.max_members} members · {group.projects.length}{" "}
                  proposals
                </span>

                <div className="space-y-2">
                  <div className="text-xs text-muted-foreground">
                    {group.guide_allocations?.length ? group.guide_allocations.map(a => `${a.faculty_name ?? a.faculty_id}${a.approved_by_hod ? " (HOD approved)" : " (pending HOD)"}`).join(", ") : "No guide assigned"}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canAssignMentor && (
                      <>
                        <span className="text-xs text-muted-foreground">Guide:</span>
                        <Select value={"UNASSIGNED"} onValueChange={(val) => handleAssignMentor(group.id, val)} disabled={assigningId === group.id}>
                          <SelectTrigger className="h-8 w-44 text-xs"><SelectValue placeholder="Assign guide" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="UNASSIGNED">Select guide...</SelectItem>
                            {mentors.map((mentor) => (<SelectItem key={mentor.id} value={mentor.id}>{mentor.full_name}</SelectItem>))}
                          </SelectContent>
                        </Select>
                      </>
                    )}
                    {canManage && group.guide_allocations?.filter(a=>!a.approved_by_hod).map(a => (
                      <Button key={a.id} size="sm" variant="outline" className="h-7 text-xs" disabled={assigningId===group.id} onClick={() => handleApproveGuide(group.id, a.id)}>Approve guide</Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
