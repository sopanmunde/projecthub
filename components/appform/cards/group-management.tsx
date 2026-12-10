"use client";

import { useState } from "react";
import { Copy, PlusCircle, Users, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AddMemberForm, type MemberFormValues } from "@/components/appform/forms/add-member-form";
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
import type { Member } from "@/types";
import { MemberCard } from "./member-card";

interface GroupManagementProps {
  groupName: string;
  joinCode: string;
  maxMembers: number;
  members: Member[];
  onGroupUpdate: (patch: { name?: string; maxMembers?: number }) => Promise<void>;
  onAddMember: (data: MemberFormValues) => Promise<void>;
  onUpdateMember: (id: string, data: MemberFormValues) => Promise<void>;
  onRemoveMember: (id: string) => Promise<void>;
}

export function GroupManagement({
  groupName,
  joinCode,
  maxMembers,
  members,
  onGroupUpdate,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
}: GroupManagementProps) {
  const [showAddMemberForm, setShowAddMemberForm] = useState(false);
  const [draftGroupName, setDraftGroupName] = useState(groupName);
  const [savingName, setSavingName] = useState(false);

  const isGroupFull = members.length >= maxMembers;

  async function handleSaveGroupName() {
    const trimmed = draftGroupName.trim();
    if (trimmed.length < 2 || trimmed === groupName) return;
    setSavingName(true);
    try {
      await onGroupUpdate({ name: trimmed });
      toast.success("Group name updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update group name.");
    } finally {
      setSavingName(false);
    }
  }

  async function handleMaxMembersChange(value: string) {
    const numValue = Number.parseInt(value, 10);
    if (Number.isNaN(numValue)) return;
    if (numValue < members.length) {
      toast.error(`Remove existing members before lowering limit below ${members.length}.`);
      return;
    }
    try {
      await onGroupUpdate({ maxMembers: numValue });
      if (members.length >= numValue) {
        setShowAddMemberForm(false);
      }
      toast.success(`Group size limit set to ${numValue}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update group limit.");
    }
  }

  async function handleCreateMember(data: MemberFormValues) {
    try {
      await onAddMember(data);
      if (members.length + 1 >= maxMembers) {
        setShowAddMemberForm(false);
      }
      toast.success(`${data.firstName} ${data.lastName} added to group.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add member.");
    }
  }

  async function handleEditMember(id: string, data: MemberFormValues) {
    try {
      await onUpdateMember(id, data);
      toast.success("Member details updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update member.");
    }
  }

  async function handleDeleteMember(id: string) {
    try {
      await onRemoveMember(id);
      toast.success("Member removed from group.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove member.");
    }
  }

  const addMemberButtonText = showAddMemberForm
    ? "Cancel Adding Member"
    : isGroupFull
      ? "Group Full"
      : "Add New Member";

  return (
    <Card className="mb-6 shadow-xs transition-all hover:border-primary/60">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div>
          <CardTitle className="text-xl flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Group Details
            <Badge
              variant="outline"
              className="ml-2 cursor-pointer font-mono text-xs"
              onClick={() => {
                navigator.clipboard.writeText(joinCode);
                toast.success(`Copied join code ${joinCode}`);
              }}
            >
              {joinCode}
              <Copy className="ml-1.5 size-3" />
            </Badge>
          </CardTitle>
          <CardDescription>
            Manage your project group (max 4 members). Share the join code with teammates.
          </CardDescription>
        </div>

        <Button
          onClick={() => setShowAddMemberForm((prev) => !prev)}
          size="sm"
          variant={showAddMemberForm ? "outline" : "default"}
          disabled={isGroupFull && !showAddMemberForm}
        >
          {showAddMemberForm ? (
            <XCircle className="mr-2 h-4 w-4" />
          ) : (
            <PlusCircle className="mr-2 h-4 w-4" />
          )}
          {addMemberButtonText}
        </Button>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="group-name-input">Group Name</Label>
            <div className="flex gap-2">
              <Input
                id="group-name-input"
                type="text"
                value={draftGroupName}
                onChange={(e) => setDraftGroupName(e.target.value)}
                placeholder="Enter group name"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={savingName || draftGroupName.trim() === groupName}
                onClick={handleSaveGroupName}
              >
                Save
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="max-members-select">Number of Group Members</Label>
            <Select value={String(maxMembers)} onValueChange={handleMaxMembersChange}>
              <SelectTrigger id="max-members-select">
                <SelectValue placeholder="Select group size (1-4)" />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4].map((num) => (
                  <SelectItem key={num} value={String(num)}>
                    {num} Member{num > 1 ? "s" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {members.length} / {maxMembers} members added.
              {isGroupFull && <span className="font-semibold"> Group is full.</span>}
            </p>
          </div>
        </div>

        {showAddMemberForm && !isGroupFull && (
          <Card className="p-6 bg-secondary/10 border border-border/60">
            <CardHeader className="p-0 pb-4 mb-4 border-b border-border/30">
              <CardTitle className="text-lg font-semibold">Enter New Member Details</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <AddMemberForm
                onSubmit={handleCreateMember}
                onCancel={() => setShowAddMemberForm(false)}
                submitButtonText="Add Member"
              />
            </CardContent>
          </Card>
        )}

        {members.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.map((member) => (
              <MemberCard
                key={member.id}
                member={member}
                onRemove={handleDeleteMember}
                onUpdate={handleEditMember}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground italic text-center py-4">
            No members added yet. Click &quot;Add New Member&quot;.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
