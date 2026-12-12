"use client";

import React, { useState } from "react";
import { Edit, Mail, Phone, Trash2, UserCircle } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import {
  AddMemberForm,
  type MemberFormValues,
} from "@/components/appform/forms/add-member-form";
import { ConfirmationDialogTrigger } from "@/components/dashboard/shared/confirmation-dialog";
import type { Member } from "@/types";

interface MemberCardProps {
  member: Member;
  onRemove: (id: string) => void;
  onUpdate: (id: string, data: MemberFormValues) => void;
}

export function MemberCard({ member, onRemove, onUpdate }: MemberCardProps) {
  const [isEditing, setIsEditing] = useState(false);

  const fullName = `${member.firstName} ${member.lastName}`;
  const initials = (
    (member.firstName?.charAt(0) || "") + (member.lastName?.charAt(0) || "")
  ).toUpperCase();

  const handleEditSubmit = (data: MemberFormValues) => {
    onUpdate(member.id, data);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <Card className="border-2 border-primary shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium">
            Editing: {fullName}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AddMemberForm
            initialData={{
              firstName: member.firstName,
              lastName: member.lastName,
              rollNo: member.rollNo,
              email: member.email,
              contact: member.contact,
            }}
            onSubmit={handleEditSubmit}
            onCancel={() => setIsEditing(false)}
            submitButtonText="Save Changes"
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gap-3 py-4 shadow-xs transition-shadow hover:shadow-md">
      <CardHeader className="px-4">
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <CardTitle className="text-base font-medium">{fullName}</CardTitle>
        </div>
        <CardAction>
          <ButtonGroup>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => setIsEditing(true)}
              aria-label="Edit member"
            >
              <Edit className="size-3.5 text-primary" />
            </Button>
            <ConfirmationDialogTrigger
              title="Remove Group Member?"
              description={`Remove ${fullName} (${member.rollNo}) from your project group?`}
              confirmLabel="Remove"
              destructive
              onConfirm={() => onRemove(member.id)}
            >
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Remove member"
              >
                <Trash2 className="size-3.5 text-destructive" />
              </Button>
            </ConfirmationDialogTrigger>
          </ButtonGroup>
        </CardAction>
      </CardHeader>
      <CardContent className="px-4">
        <ItemGroup className="rounded-md border">
          <Item size="sm" className="px-3 py-2">
            <ItemMedia>
              <UserCircle className="size-4 text-muted-foreground" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle className="text-xs font-normal">
                Roll No: {member.rollNo}
              </ItemTitle>
            </ItemContent>
          </Item>
          <ItemSeparator />
          <Item size="sm" className="px-3 py-2">
            <ItemMedia>
              <Mail className="size-4 text-muted-foreground" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle className="text-xs font-normal">
                <a href={`mailto:${member.email}`} className="hover:underline">
                  {member.email}
                </a>
              </ItemTitle>
            </ItemContent>
          </Item>
          <ItemSeparator />
          <Item size="sm" className="px-3 py-2">
            <ItemMedia>
              <Phone className="size-4 text-muted-foreground" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle className="text-xs font-normal">
                {member.contact}
              </ItemTitle>
            </ItemContent>
          </Item>
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
