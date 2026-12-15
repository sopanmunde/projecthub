"use client";

import * as React from "react";
import { useState } from "react";
import { BellRing, Megaphone, Send } from "lucide-react";
import { toast } from "sonner";
import { SquircleIcon, type IconTone } from "@/components/dashboard/shared/icon-badge";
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
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import {
  workspaceApi,
  type AnnouncementDto,
  type DepartmentDto,
} from "@/lib/backend-client";

interface AnnouncementsPanelProps {
  announcements: AnnouncementDto[];
  departments?: DepartmentDto[];
  canPost?: boolean;
  allowCollegeScope?: boolean;
  departmentId?: string | null;
  batchId?: string | null;
  onRefresh: () => void | Promise<void>;
}

export function AnnouncementsPanel({
  announcements,
  departments = [],
  canPost = true,
  allowCollegeScope = false,
  departmentId,
  batchId,
  onRefresh,
}: AnnouncementsPanelProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [scope, setScope] = useState<string>(
    allowCollegeScope
      ? "COLLEGE"
      : batchId
        ? "BATCH"
        : departmentId
          ? "DEPARTMENT"
          : "COLLEGE"
  );
  const [deptId, setDeptId] = useState<string>(departmentId ?? "NONE");
  const [posting, setPosting] = useState(false);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPosting(true);
    try {
      await workspaceApi.createAnnouncement({
        title: title.trim(),
        body: body.trim(),
        scope,
        department_id:
          scope === "DEPARTMENT" && deptId !== "NONE"
            ? deptId
            : scope === "BATCH"
              ? (departmentId ?? null)
              : null,
        batch_id: scope === "BATCH" ? (batchId ?? null) : null,
      });
      toast.success("Announcement posted.");
      setTitle("");
      setBody("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to post announcement."
      );
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {canPost && (
        <Card className="lg:col-span-5 shadow-xs">
          <CardHeader className="flex flex-row items-center gap-3 space-y-0">
            <SquircleIcon icon={Megaphone} tone="blue" size="md" />
            <div>
              <CardTitle className="text-base">New Announcement</CardTitle>
              <CardDescription>
                Broadcast an official notice to the institution, department, or batch.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePost}>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="ann-title">Title</FieldLabel>
                  <Input
                    id="ann-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Mid-review schedule published"
                    required
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="ann-body">Message</FieldLabel>
                  <Textarea
                    id="ann-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={4}
                    placeholder="Write the announcement..."
                    required
                  />
                  <FieldDescription>
                    Visible to all users within the selected audience scope.
                  </FieldDescription>
                </Field>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="ann-scope">Scope</FieldLabel>
                    <Select value={scope} onValueChange={setScope}>
                      <SelectTrigger id="ann-scope">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="COLLEGE">Whole college</SelectItem>
                        <SelectItem value="DEPARTMENT">Department</SelectItem>
                        {batchId && <SelectItem value="BATCH">Active batch</SelectItem>}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="ann-dept">Department</FieldLabel>
                    <Select
                      value={deptId}
                      onValueChange={setDeptId}
                      disabled={scope !== "DEPARTMENT"}
                    >
                      <SelectTrigger id="ann-dept">
                        <SelectValue placeholder="Select dept" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">Select...</SelectItem>
                        {departments.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <Button type="submit" disabled={posting} className="w-full">
                  {posting ? (
                    <Spinner className="mr-1.5 size-4" />
                  ) : (
                    <Send className="mr-1.5 size-4" />
                  )}
                  {posting ? "Posting..." : "Post Announcement"}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className={canPost ? "lg:col-span-7 shadow-xs" : "lg:col-span-12 shadow-xs"}>
        <CardHeader>
          <CardTitle className="text-base">Recent Announcements</CardTitle>
          <CardDescription>Latest notices sent across the system</CardDescription>
          <CardAction>
            <Badge variant="secondary" className="font-mono text-xs tabular-nums">
              {announcements.length}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          {announcements.length === 0 ? (
            <EmptyState
              title="No announcements yet"
              description="Posted notices for your scope will appear here."
              icon={Megaphone}
              compact
            />
          ) : (
            <ScrollArea className="max-h-[420px]">
              <ItemGroup className="rounded-xl border divide-y">
                {announcements.map((a) => {
                  const scopeTone: IconTone =
                    a.scope === "DEPARTMENT"
                      ? "emerald"
                      : a.scope === "BATCH"
                        ? "violet"
                        : "blue";
                  const badgeClass =
                    a.scope === "DEPARTMENT"
                      ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/20"
                      : a.scope === "BATCH"
                        ? "bg-violet-500/15 text-violet-500 border-violet-500/20"
                        : "bg-blue-500/15 text-blue-500 border-blue-500/20";
                  return (
                    <Item key={a.id} size="sm" className="items-start gap-3 p-4">
                      <SquircleIcon icon={BellRing} tone={scopeTone} size="sm" />
                      <ItemContent>
                        <ItemHeader>
                          <ItemTitle className="text-sm font-semibold">{a.title}</ItemTitle>
                          <Badge variant="outline" className={`shrink-0 text-xs ${badgeClass}`}>
                            {a.scope}
                            {a.department_name ? ` · ${a.department_name}` : ""}
                            {a.batch_name ? ` · ${a.batch_name}` : ""}
                          </Badge>
                        </ItemHeader>
                        <ItemDescription className="line-clamp-none whitespace-pre-wrap text-xs leading-relaxed">
                          {a.body}
                        </ItemDescription>
                        <ItemFooter className="pt-1.5 text-[11px] text-muted-foreground">
                          <span>By {a.author_name ?? "System"}</span>
                          <span>{new Date(a.created_at).toLocaleString()}</span>
                        </ItemFooter>
                      </ItemContent>
                    </Item>
                  );
                })}
              </ItemGroup>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
