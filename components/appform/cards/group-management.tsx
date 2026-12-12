"use client";

import { useState } from "react";
import { Copy, PlusCircle, Users, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  AddMemberForm,
  type MemberFormValues,
} from "@/components/appform/forms/add-member-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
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
      toast.error(
        error instanceof Error ? error.message : "Failed to update group name."
      );
    } finally {
      setSavingName(false);
    }
  }

  async function handleMaxMembersChange(value: string) {
    const numValue = Number.parseInt(value, 10);
    if (Number.isNaN(numValue)) return;
    if (numValue < members.length) {
      toast.error(
        `Remove existing members before lowering limit below ${members.length}.`
      );
      return;
    }
    try {
      await onGroupUpdate({ maxMembers: numValue });
      if (members.length >= numValue) {
        setShowAddMemberForm(false);
      }
      toast.success(`Group size limit set to ${numValue}.`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update group limit."
      );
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
      toast.error(
        error instanceof Error ? error.message : "Failed to add member."
      );
    }
  }

  async function handleEditMember(id: string, data: MemberFormValues) {
    try {
      await onUpdateMember(id, data);
      toast.success("Member details updated.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update member."
      );
    }
  }

  async function handleDeleteMember(id: string) {
    try {
      await onRemoveMember(id);
      toast.success("Member removed from group.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to remove member."
      );
    }
  }

  const addMemberButtonText = showAddMemberForm
    ? "Cancel Adding Member"
    : isGroupFull
      ? "Group Full"
      : "Add New Member";

  return (
    <Card className="shadow-xs transition-all hover:border-primary/60">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-xl">
          <Users className="h-5 w-5 text-primary" />
          Group Details
          <Badge
            variant="outline"
            className="cursor-pointer font-mono text-xs"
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
          Manage your project group (max 4 members). Share the join code with
          teammates.
        </CardDescription>
        <CardAction>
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
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-6">
        <FieldGroup className="grid gap-4 md:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="group-name-input">Group Name</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="group-name-input"
                type="text"
                value={draftGroupName}
                onChange={(e) => setDraftGroupName(e.target.value)}
                placeholder="Enter group name"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  variant="outline"
                  disabled={savingName || draftGroupName.trim() === groupName}
                  onClick={handleSaveGroupName}
                >
                  Save
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>

          <Field>
            <FieldLabel htmlFor="max-members-select">
              Number of Group Members
            </FieldLabel>
            <Select
              value={String(maxMembers)}
              onValueChange={handleMaxMembersChange}
            >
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
            <FieldDescription className="text-xs">
              {members.length} / {maxMembers} members added.
              {isGroupFull && (
                <span className="font-semibold"> Group is full.</span>
              )}
            </FieldDescription>
          </Field>
        </FieldGroup>

        {showAddMemberForm && !isGroupFull && (
          <Card className="border bg-secondary/10">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">
                Enter New Member Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AddMemberForm
                onSubmit={handleCreateMember}
                onCancel={() => setShowAddMemberForm(false)}
                submitButtonText="Add Member"
              />
            </CardContent>
          </Card>
        )}

        {members.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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
          <EmptyState
            title="No members added yet"
            description='Click "Add New Member" above to populate your team roster.'
            icon={Users}
            compact
          />
        )}
      </CardContent>
    </Card>
  );
}
