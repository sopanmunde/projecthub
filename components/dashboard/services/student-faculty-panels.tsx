"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  FileUp,
  FolderTree,
  Kanban as KanbanIcon,
  ListTodo,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { FileTree, type FileTreeNode } from "@/components/ui/file-tree";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Kanban, type KanbanColumn } from "@/components/ui/kanban";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import {
  workspaceApi,
  type FeedbackDto,
  type GroupMemberDto,
  type MeetingLogDto,
  type MilestoneDto,
  type ProjectDto,
  type SubmissionDto,
  type TaskDto,
} from "@/lib/backend-client";

/* -------------------------------------------------------------------------- */
/* Milestones & Tasks                                                         */
/* -------------------------------------------------------------------------- */

export function MilestonesTasksPanel({
  milestones,
  projects,
  members = [],
  mode,
  onRefresh,
}: {
  milestones: MilestoneDto[];
  projects: ProjectDto[];
  members?: GroupMemberDto[];
  mode: "student" | "faculty" | "hod";
  onRefresh: () => void | Promise<void>;
}) {
  const [msProjectId, setMsProjectId] = useState(projects[0]?.id ?? "");
  const [msTitle, setMsTitle] = useState("");
  const [msDueDate, setMsDueDate] = useState<Date | undefined>(
    () => new Date(Date.now() + 7 * 86400_000)
  );
  const [taskTitles, setTaskTitles] = useState<Record<string, string>>({});
  const [taskAssignees, setTaskAssignees] = useState<Record<string, string>>({});
  const [taskNotes, setTaskNotes] = useState<Record<string, string>>({});
  const [reviewComments, setReviewComments] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "board">("list");

  async function handleCreateMilestone(e: React.FormEvent) {
    e.preventDefault();
    const targetProject = msProjectId || projects[0]?.id;
    if (!targetProject || !msTitle.trim()) return;
    setBusyId("new-ms");
    try {
      await workspaceApi.createMilestone({
        project_id: targetProject,
        title: msTitle.trim(),
        due_date: msDueDate ? msDueDate.toISOString() : undefined,
      });
      toast.success("Milestone created.");
      setMsTitle("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create milestone."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddTask(milestoneId: string) {
    const title = (taskTitles[milestoneId] ?? "").trim();
    if (!title) return;
    setBusyId(milestoneId);
    try {
      const assigned = taskAssignees[milestoneId];
      await workspaceApi.createTask({
        milestone_id: milestoneId,
        title,
        assigned_to: assigned && assigned !== "ANY" ? assigned : undefined,
      });
      toast.success("Task added.");
      setTaskTitles((prev) => ({ ...prev, [milestoneId]: "" }));
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add task.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleTaskStatus(
    taskId: string,
    nextStatus: string,
    notes?: string
  ) {
    setBusyId(taskId);
    try {
      await workspaceApi.updateTask(taskId, { status: nextStatus, notes });
      toast.success(
        `Task marked ${nextStatus.replace("_", " ").toLowerCase()}.`
      );
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update task."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleMilestoneStatus(milestoneId: string, status: string) {
    setBusyId(milestoneId);
    try {
      await workspaceApi.updateMilestone(milestoneId, {
        status,
        review_notes: reviewComments[milestoneId]?.trim() || undefined,
      });
      toast.success(`Milestone ${status.toLowerCase()}.`);
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update milestone."
      );
    } finally {
      setBusyId(null);
    }
  }

  const kanbanColumns: KanbanColumn<TaskDto & { milestoneTitle: string }>[] =
    useMemo(() => {
      const allTasks = milestones.flatMap((ms) =>
        ms.tasks.map((t) => ({ ...t, milestoneTitle: ms.title }))
      );
      return [
        {
          id: "TODO",
          title: `To Do (${allTasks.filter((t) => t.status === "TODO").length})`,
          items: allTasks.filter((t) => t.status === "TODO"),
        },
        {
          id: "IN_PROGRESS",
          title: `In Progress (${allTasks.filter((t) => t.status === "IN_PROGRESS").length})`,
          items: allTasks.filter((t) => t.status === "IN_PROGRESS"),
        },
        {
          id: "DONE",
          title: `Done (${allTasks.filter((t) => t.status === "DONE").length})`,
          items: allTasks.filter((t) => t.status === "DONE"),
        },
      ];
    }, [milestones]);

  return (
    <div className="space-y-4">
      {(mode === "faculty" || mode === "student") && projects.length > 0 && (
        <WireframeCard
          title="Add milestone"
          subtitle="Plan upcoming deliverable checkpoints with due dates"
        >
          <form onSubmit={handleCreateMilestone}>
            <FieldGroup className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <Field className="md:col-span-3">
                <FieldLabel className="text-xs">Project</FieldLabel>
                <Select
                  value={msProjectId || projects[0]?.id || ""}
                  onValueChange={setMsProjectId}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field className="md:col-span-5">
                <FieldLabel htmlFor="ms-title" className="text-xs">
                  Milestone Title
                </FieldLabel>
                <Input
                  id="ms-title"
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="e.g. Phase-2 Backend Integration"
                  className="h-8 text-xs"
                  required
                />
              </Field>

              <Field className="md:col-span-4">
                <FieldLabel className="text-xs">Due Date</FieldLabel>
                <div className="flex gap-2">
                  <DatePicker
                    value={msDueDate}
                    onChange={setMsDueDate}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="h-8 shrink-0 text-xs"
                    disabled={busyId === "new-ms"}
                  >
                    {busyId === "new-ms" ? (
                      <Spinner className="mr-1 size-3" />
                    ) : (
                      <Plus className="mr-1 size-3.5" />
                    )}
                    Add
                  </Button>
                </div>
              </Field>
            </FieldGroup>
          </form>
        </WireframeCard>
      )}

      <WireframeCard
        title="Milestones and tasks"
        subtitle="Milestone progress, approvals, and task board"
        metric={milestones.length}
        highlighted
        action={
          milestones.length > 0 ? (
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={viewMode}
              onValueChange={(v) => {
                if (v) setViewMode(v as "list" | "board");
              }}
            >
              <ToggleGroupItem value="list" aria-label="List view" className="h-7 px-2 text-xs">
                <ListTodo className="mr-1 size-3.5" />
                List
              </ToggleGroupItem>
              <ToggleGroupItem value="board" aria-label="Kanban board" className="h-7 px-2 text-xs">
                <KanbanIcon className="mr-1 size-3.5" />
                Board
              </ToggleGroupItem>
            </ToggleGroup>
          ) : undefined
        }
      >
        {milestones.length === 0 ? (
          <EmptyState
            title="No milestones recorded yet"
            description="Add a milestone above to start organizing project deliverables and tasks."
            icon={ListTodo}
            compact
          />
        ) : viewMode === "board" ? (
          <Kanban
            columns={kanbanColumns}
            renderItem={(task) => {
              const nextMap: Record<string, string> = {
                TODO: "IN_PROGRESS",
                IN_PROGRESS: "DONE",
                DONE: "TODO",
              };
              const nextStatus = nextMap[task.status] ?? "IN_PROGRESS";
              return (
                <div className="space-y-1.5">
                  <div className="font-medium text-xs">{task.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {task.milestoneTitle} · {task.assigned_to_name ?? "Group"}
                  </div>
                  {mode === "student" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={busyId === task.id}
                      onClick={() => handleTaskStatus(task.id, nextStatus, task.notes ?? undefined)}
                    >
                      Move to {nextStatus.replace("_", " ")}
                    </Button>
                  )}
                </div>
              );
            }}
          />
        ) : (
          <div className="space-y-4">
            {milestones.map((ms) => {
              const doneCount = ms.tasks.filter((t) => t.status === "DONE").length;
              const pct = ms.tasks.length
                ? Math.round((doneCount / ms.tasks.length) * 100)
                : ms.status === "APPROVED"
                  ? 100
                  : 0;

              return (
                <Collapsible
                  key={ms.id}
                  defaultOpen
                  className="rounded-lg border bg-background/70 p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CollapsibleTrigger className="flex items-center gap-1.5 rounded-sm text-left font-semibold text-sm outline-none transition-colors duration-150 hover:text-primary focus-visible:ring-ring/50 focus-visible:ring-[3px]">
                          <ChevronDown className="size-4 text-muted-foreground" />
                          {ms.title}
                        </CollapsibleTrigger>
                        <StatusBadge status={ms.status} />
                        {ms.is_overdue && (
                          <Badge variant="destructive" className="text-xs">
                            Overdue
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {ms.project_title} ({ms.group_name})
                        {ms.due_date
                          ? ` · Due ${new Date(ms.due_date).toLocaleDateString()}`
                          : ""}
                      </p>
                      {ms.review_notes && (
                        <p className="text-xs text-blue-600 dark:text-blue-400">
                          Review Note: {ms.review_notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {mode === "faculty" && ms.status !== "APPROVED" && (
                        <>
                          <Input
                            value={reviewComments[ms.id] ?? ""}
                            onChange={(e) =>
                              setReviewComments((prev) => ({
                                ...prev,
                                [ms.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional comment..."
                            className="h-7 w-40 text-xs"
                          />
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            disabled={busyId === ms.id}
                            onClick={() => handleMilestoneStatus(ms.id, "APPROVED")}
                          >
                            <CheckCircle2 className="mr-1 size-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            disabled={busyId === ms.id}
                            onClick={() => handleMilestoneStatus(ms.id, "RETURNED")}
                          >
                            <RotateCcw className="mr-1 size-3.5" />
                            Return
                          </Button>
                        </>
                      )}

                      {mode === "student" &&
                        (ms.status === "PENDING" || ms.status === "RETURNED") && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            disabled={busyId === ms.id}
                            onClick={() =>
                              handleMilestoneStatus(ms.id, "SUBMITTED")
                            }
                          >
                            Submit for Review
                          </Button>
                        )}
                    </div>
                  </div>

                  {ms.tasks.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Progress value={pct} className="h-1.5 flex-1" />
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {doneCount}/{ms.tasks.length} ({pct}%)
                      </span>
                    </div>
                  )}

                  <CollapsibleContent className="space-y-2 border-l-2 border-muted pl-3">
                    {ms.tasks.length > 0 && (
                      <ItemGroup className="rounded-md border">
                        {ms.tasks.map((t, idx) => {
                          const nextMap: Record<string, string> = {
                            TODO: "IN_PROGRESS",
                            IN_PROGRESS: "DONE",
                            DONE: "TODO",
                          };
                          const nextStatus = nextMap[t.status] ?? "IN_PROGRESS";
                          return (
                            <React.Fragment key={t.id}>
                              <Item size="sm">
                                <ItemContent>
                                  <ItemTitle className="text-xs">
                                    <span
                                      className={
                                        t.status === "DONE"
                                          ? "line-through text-muted-foreground"
                                          : ""
                                      }
                                    >
                                      {t.title}
                                    </span>
                                    <Badge
                                      variant={
                                        t.status === "DONE"
                                          ? "default"
                                          : "secondary"
                                      }
                                      className="text-xs"
                                    >
                                      {t.status.replace("_", " ")}
                                    </Badge>
                                  </ItemTitle>
                                  <ItemDescription className="text-xs">
                                    Assigned: {t.assigned_to_name ?? "Group"}
                                    {t.due_date
                                      ? ` · Due ${new Date(t.due_date).toLocaleDateString()}`
                                      : ""}
                                    {t.notes ? ` · "${t.notes}"` : ""}
                                  </ItemDescription>
                                </ItemContent>

                                {mode === "student" && (
                                  <ItemActions className="flex-wrap">
                                    <Input
                                      value={taskNotes[t.id] ?? t.notes ?? ""}
                                      onChange={(e) =>
                                        setTaskNotes((prev) => ({
                                          ...prev,
                                          [t.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="Add comment..."
                                      className="h-7 w-32 text-xs"
                                    />
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-7 text-xs"
                                      disabled={busyId === t.id}
                                      onClick={() =>
                                        handleTaskStatus(
                                          t.id,
                                          t.status,
                                          taskNotes[t.id]
                                        )
                                      }
                                    >
                                      Save Note
                                    </Button>
                                    <Button
                                      size="sm"
                                      className="h-7 text-xs"
                                      disabled={busyId === t.id}
                                      onClick={() =>
                                        handleTaskStatus(
                                          t.id,
                                          nextStatus,
                                          taskNotes[t.id]
                                        )
                                      }
                                    >
                                      Mark {nextStatus.replace("_", " ")}
                                    </Button>
                                  </ItemActions>
                                )}
                              </Item>
                              {idx < ms.tasks.length - 1 && <ItemSeparator />}
                            </React.Fragment>
                          );
                        })}
                      </ItemGroup>
                    )}

                    {mode === "student" && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Input
                          value={taskTitles[ms.id] ?? ""}
                          onChange={(e) =>
                            setTaskTitles((prev) => ({
                              ...prev,
                              [ms.id]: e.target.value,
                            }))
                          }
                          placeholder="New task title..."
                          className="h-7 min-w-[160px] flex-1 text-xs"
                        />
                        {members.length > 0 && (
                          <Select
                            value={taskAssignees[ms.id] ?? "ANY"}
                            onValueChange={(val) =>
                              setTaskAssignees((prev) => ({
                                ...prev,
                                [ms.id]: val,
                              }))
                            }
                          >
                            <SelectTrigger className="h-7 w-36 text-xs">
                              <SelectValue placeholder="Assign to" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ANY">Any member</SelectItem>
                              {members
                                .filter((m) => m.user_id)
                                .map((m) => (
                                  <SelectItem
                                    key={m.id}
                                    value={m.user_id as string}
                                  >
                                    {m.first_name} {m.last_name}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-7 text-xs"
                          disabled={busyId === ms.id}
                          onClick={() => handleAddTask(ms.id)}
                        >
                          {busyId === ms.id && (
                            <Spinner className="mr-1 size-3" />
                          )}
                          + Add Task
                        </Button>
                      </div>
                    )}
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </div>
        )}
      </WireframeCard>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Uploads and Version History (Leader-only submit)                           */
/* -------------------------------------------------------------------------- */

export function SubmissionsPanel({
  submissions,
  projects,
  milestones,
  mode,
  isGroupLeader = false,
  onRefresh,
}: {
  submissions: SubmissionDto[];
  projects: ProjectDto[];
  milestones: MilestoneDto[];
  mode: "student" | "faculty" | "hod";
  isGroupLeader?: boolean;
  onRefresh: () => void | Promise<void>;
}) {
  const [milestoneId, setMilestoneId] = useState(milestones[0]?.id ?? "");
  const [fileName, setFileName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    const pid = projects[0]?.id;
    if (!pid || !fileName.trim()) return;
    setSubmitting(true);
    try {
      await workspaceApi.createSubmission({
        project_id: pid,
        milestone_id: milestoneId || milestones[0]?.id || undefined,
        file_name: fileName.trim(),
        notes: notes.trim() || undefined,
      });
      toast.success("Milestone deliverable submitted.");
      setFileName("");
      setNotes("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit file."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFacultyReview(
    id: string,
    status: "APPROVED" | "RETURNED"
  ) {
    try {
      await workspaceApi.reviewSubmission(id, {
        status,
        notes: reviewNotes[id]?.trim() || undefined,
      });
      toast.success(`Submission ${status.toLowerCase()}.`);
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to review submission."
      );
    }
  }

  const fileTreeItems: FileTreeNode[] = useMemo(() => {
    const grouped = new Map<string, FileTreeNode[]>();
    for (const sub of submissions) {
      const folder = sub.milestone_title ?? sub.project_title ?? "Deliverables";
      const children = grouped.get(folder) ?? [];
      children.push({ name: `${sub.file_name} (v${sub.version})` });
      grouped.set(folder, children);
    }
    return Array.from(grouped.entries()).map(([name, children]) => ({
      name,
      children,
    }));
  }, [submissions]);

  return (
    <div className="space-y-4">
      {mode === "student" && (
        <WireframeCard
          title="Submit milestone deliverable"
          subtitle="Only the group leader can submit new versions"
          highlighted={isGroupLeader}
        >
          {!isGroupLeader ? (
            <Alert className="border-amber-500/40 bg-amber-500/5">
              <Lock className="size-4 text-amber-600" />
              <AlertTitle className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                Leader-only uploads
              </AlertTitle>
              <AlertDescription className="text-xs text-amber-700/90 dark:text-amber-400/90">
                Only the group leader can submit files. You can inspect all uploaded versions below.
              </AlertDescription>
            </Alert>
          ) : (
            <form onSubmit={handleUpload}>
              <FieldGroup className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <Field>
                  <FieldLabel className="text-xs">Milestone</FieldLabel>
                  <Select
                    value={milestoneId || milestones[0]?.id || ""}
                    onValueChange={setMilestoneId}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select milestone" />
                    </SelectTrigger>
                    <SelectContent>
                      {milestones.map((ms) => (
                        <SelectItem key={ms.id} value={ms.id}>
                          {ms.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel className="text-xs">
                    Choose File or Enter Filename
                  </FieldLabel>
                  <Input
                    type="file"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setFileName(f.name);
                    }}
                    className="h-8 text-xs"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="sub-fname" className="text-xs">
                    File Name
                  </FieldLabel>
                  <Input
                    id="sub-fname"
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    placeholder="architecture_v2.pdf"
                    className="h-8 text-xs"
                    required
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="sub-notes" className="text-xs">
                    Version Notes
                  </FieldLabel>
                  <div className="flex gap-2">
                    <Input
                      id="sub-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Summary of changes..."
                      className="h-8 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className="h-8 shrink-0 text-xs"
                      disabled={submitting}
                    >
                      {submitting ? (
                        <Spinner className="mr-1 size-3" />
                      ) : (
                        <Upload className="mr-1 size-3.5" />
                      )}
                      Submit
                    </Button>
                  </div>
                </Field>
              </FieldGroup>
            </form>
          )}
        </WireframeCard>
      )}

      <WireframeCard
        title="Uploads and versions"
        subtitle="Files for each milestone with version history (Only the group leader can submit)"
        metric={submissions.length}
      >
        {submissions.length === 0 ? (
          <EmptyState
            title="No files submitted yet"
            description="Deliverables uploaded by the group leader will appear here with version history."
            icon={FileUp}
            compact
          />
        ) : (
          <div className="space-y-3">
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="outline" size="sm" className="h-7 text-xs">
                  <FolderTree className="mr-1.5 size-3.5" />
                  Browse Deliverable Tree ({fileTreeItems.length} milestone folder
                  {fileTreeItems.length === 1 ? "" : "s"})
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 rounded-lg border bg-muted/20 p-3">
                <FileTree items={fileTreeItems} />
              </CollapsibleContent>
            </Collapsible>

            <ItemGroup className="rounded-lg border">
              {submissions.map((sub, idx) => (
                <React.Fragment key={sub.id}>
                  <Item size="sm">
                    <ItemMedia variant="icon">
                      <FileUp className="size-4 text-primary" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle className="text-xs">
                        <span>{sub.file_name}</span>
                        <Badge variant="outline" className="text-xs">
                          v{sub.version}
                        </Badge>
                        <StatusBadge status={sub.status} />
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {sub.milestone_title ?? sub.project_title} · Submitted by{" "}
                        {sub.submitted_by_name ?? "Leader"} ·{" "}
                        {new Date(sub.created_at).toLocaleString()}
                        {sub.notes ? ` · "${sub.notes}"` : ""}
                      </ItemDescription>
                    </ItemContent>

                    {mode === "faculty" && sub.status === "SUBMITTED" && (
                      <ItemActions className="flex-wrap">
                        <Input
                          value={reviewNotes[sub.id] ?? ""}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({
                              ...prev,
                              [sub.id]: e.target.value,
                            }))
                          }
                          placeholder="Review comments..."
                          className="h-7 w-40 text-xs"
                        />
                        <Button
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => handleFacultyReview(sub.id, "APPROVED")}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => handleFacultyReview(sub.id, "RETURNED")}
                        >
                          Return
                        </Button>
                      </ItemActions>
                    )}
                  </Item>
                  {idx < submissions.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          </div>
        )}
      </WireframeCard>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Meetings & Feedback                                                        */
/* -------------------------------------------------------------------------- */

export function FeedbackMeetingsPanel({
  feedback,
  meetings,
  projects,
  mode,
  onRefresh,
}: {
  feedback: FeedbackDto[];
  meetings: MeetingLogDto[];
  projects: ProjectDto[];
  mode: "faculty" | "student";
  onRefresh: () => void | Promise<void>;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [summary, setSummary] = useState("");
  const [actionItems, setActionItems] = useState("");
  const [fbMessage, setFbMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleLogMeeting(e: React.FormEvent) {
    e.preventDefault();
    const pid = projectId || projects[0]?.id;
    if (!pid || !summary.trim()) return;
    setSaving(true);
    try {
      await workspaceApi.createMeeting({
        project_id: pid,
        summary: summary.trim(),
        action_items: actionItems.trim() || undefined,
      });
      toast.success("Meeting recorded.");
      setSummary("");
      setActionItems("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to log meeting."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handlePostFeedback(e: React.FormEvent) {
    e.preventDefault();
    const pid = projectId || projects[0]?.id;
    if (!pid || !fbMessage.trim()) return;
    setSaving(true);
    try {
      await workspaceApi.createFeedback({
        project_id: pid,
        message: fbMessage.trim(),
      });
      toast.success("Feedback posted for group.");
      setFbMessage("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to post feedback."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {mode === "faculty" && projects.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <WireframeCard
            title="Record a meeting with a group"
            subtitle="Log discussion points and next action items"
            highlighted
          >
            <form onSubmit={handleLogMeeting}>
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel className="text-xs">Group Project</FieldLabel>
                  <Select
                    value={projectId || projects[0]?.id || ""}
                    onValueChange={setProjectId}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select group project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.group_name ?? "Group"} — {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="mtg-summary" className="text-xs">
                    Meeting Summary
                  </FieldLabel>
                  <Textarea
                    id="mtg-summary"
                    rows={3}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Meeting summary..."
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="mtg-actions" className="text-xs">
                    Action Items
                  </FieldLabel>
                  <Input
                    id="mtg-actions"
                    value={actionItems}
                    onChange={(e) => setActionItems(e.target.value)}
                    placeholder="Action items for next week..."
                    className="h-8 text-xs"
                  />
                </Field>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving && <Spinner className="mr-1.5 size-3.5" />}
                  Record Meeting
                </Button>
              </FieldGroup>
            </form>
          </WireframeCard>

          <WireframeCard
            title="Write feedback the group can read"
            subtitle="Guide comments appear immediately on Student workspace"
          >
            <form onSubmit={handlePostFeedback}>
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel className="text-xs">Group Project</FieldLabel>
                  <Select
                    value={projectId || projects[0]?.id || ""}
                    onValueChange={setProjectId}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select group project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.group_name ?? "Group"} — {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="fb-msg" className="text-xs">
                    Feedback Message
                  </FieldLabel>
                  <Textarea
                    id="fb-msg"
                    rows={4}
                    value={fbMessage}
                    onChange={(e) => setFbMessage(e.target.value)}
                    placeholder="Constructive review comments..."
                    required
                  />
                </Field>
                <Button type="submit" size="sm" variant="outline" disabled={saving}>
                  {saving && <Spinner className="mr-1.5 size-3.5" />}
                  Post Feedback
                </Button>
              </FieldGroup>
            </form>
          </WireframeCard>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <WireframeCard
          title="Guide feedback"
          subtitle="Comments posted by mentors and reviewers"
          metric={feedback.length}
        >
          {feedback.length === 0 ? (
            <EmptyState
              title="No feedback comments yet"
              icon={MessageSquare}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {feedback.map((f, idx) => (
                <React.Fragment key={f.id}>
                  <Item size="sm">
                    <ItemMedia variant="icon">
                      <MessageSquare className="size-4 text-primary" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle className="w-full justify-between text-xs">
                        <span>{f.author_name ?? "Guide"}</span>
                        <span className="font-normal text-muted-foreground">
                          {new Date(f.created_at).toLocaleDateString()}
                        </span>
                      </ItemTitle>
                      <ItemDescription className="line-clamp-none text-xs text-foreground">
                        {f.message}
                      </ItemDescription>
                      <p className="text-xs text-muted-foreground">
                        {f.project_title} ({f.group_name})
                      </p>
                    </ItemContent>
                  </Item>
                  {idx < feedback.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>

        <WireframeCard
          title="Meeting log"
          subtitle="Recorded mentor checkpoints and action items"
          metric={meetings.length}
        >
          {meetings.length === 0 ? (
            <EmptyState
              title="No meetings logged yet"
              icon={Calendar}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {meetings.map((m, idx) => (
                <React.Fragment key={m.id}>
                  <Item size="sm">
                    <ItemMedia variant="icon">
                      <Calendar className="size-4 text-primary" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle className="w-full justify-between text-xs">
                        <span>
                          {m.faculty_name ?? "Faculty"} · {m.group_name}
                        </span>
                        <span className="font-normal text-muted-foreground">
                          {new Date(m.meeting_date).toLocaleDateString()}
                        </span>
                      </ItemTitle>
                      <ItemDescription className="line-clamp-none text-xs text-foreground">
                        {m.summary}
                      </ItemDescription>
                      {m.action_items && (
                        <p className="text-xs text-blue-600 dark:text-blue-400">
                          Next: {m.action_items}
                        </p>
                      )}
                    </ItemContent>
                  </Item>
                  {idx < meetings.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>
      </div>
    </div>
  );
}
