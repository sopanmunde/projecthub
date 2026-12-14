"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  ArrowUpDown,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Lock,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Stepper } from "@/components/ui/stepper";
import { ConfirmationDialog } from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import {
  apiFetch,
  workspaceApi,
  type CoordinatorBatchDto,
  type ProjectDto,
  type ProjectMarksDto,
  type ReviewDto,
} from "@/lib/backend-client";

/* -------------------------------------------------------------------------- */
/* Coordinators per Batch (HOD / Admin)                                       */
/* -------------------------------------------------------------------------- */

export function CoordinatorAssignPanel({
  coordinators,
  canAssign = true,
  onRefresh,
}: {
  coordinators: CoordinatorBatchDto[];
  canAssign?: boolean;
  onRefresh: () => void | Promise<void>;
}) {
  const [busyBatchId, setBusyBatchId] = useState<string | null>(null);

  async function handleAssign(batchId: string, coordinatorId: string) {
    if (!coordinatorId) return;
    setBusyBatchId(batchId);
    try {
      await workspaceApi.assignCoordinator({
        batch_id: batchId,
        coordinator_id: coordinatorId,
      });
      toast.success("Batch coordinator updated.");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to appoint coordinator."
      );
    } finally {
      setBusyBatchId(null);
    }
  }

  const columns: ColumnDef<CoordinatorBatchDto>[] = [
    {
      accessorKey: "batch_name",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Batch
          <ArrowUpDown className="ml-1.5 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <div>
          <div className="text-xs font-medium">{row.original.batch_name}</div>
          <div className="text-xs text-muted-foreground">
            {row.original.semester ?? "—"} · {row.original.academic_year_name}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "department_name",
      header: "Department",
      cell: ({ row }) => (
        <span className="text-xs">{row.original.department_name}</span>
      ),
    },
    {
      accessorKey: "coordinator_name",
      header: "Current Coordinator",
      cell: ({ row }) =>
        row.original.coordinator_name ? (
          <div>
            <div className="text-xs font-medium">
              {row.original.coordinator_name}
            </div>
            <div className="text-xs text-muted-foreground">
              {row.original.coordinator_email}
            </div>
          </div>
        ) : (
          <Badge variant="secondary" className="text-xs">
            Unassigned
          </Badge>
        ),
    },
    ...(canAssign
      ? [
          {
            id: "appoint",
            header: "Appoint / Change",
            cell: ({ row }) => {
              const b = row.original;
              if (b.eligible_faculty.length === 0) {
                return (
                  <span className="text-xs text-muted-foreground">
                    No department faculty
                  </span>
                );
              }
              return (
                <div className="flex items-center gap-2">
                  <Autocomplete
                    size="sm"
                    className="w-56 text-xs"
                    placeholder="Appoint faculty..."
                    searchPlaceholder="Search faculty..."
                    value={b.coordinator_id ?? ""}
                    disabled={busyBatchId === b.batch_id}
                    options={b.eligible_faculty.map((f) => ({
                      value: f.id,
                      label: f.full_name,
                    }))}
                    onValueChange={(fid) => void handleAssign(b.batch_id, fid)}
                  />
                  {busyBatchId === b.batch_id && (
                    <Spinner className="size-3.5 text-primary" />
                  )}
                </div>
              );
            },
          } satisfies ColumnDef<CoordinatorBatchDto>,
        ]
      : []),
  ];

  return (
    <WireframeCard
      title="Coordinators"
      subtitle="Current coordinator per batch, appoint or change"
      metric={coordinators.length}
    >
      <DataTable
        columns={columns}
        data={coordinators}
        enableGlobalSearch
        searchPlaceholder="Search batch, department, or faculty..."
        pageSize={8}
        emptyState={
          <EmptyState
            title="No batches found in your department scope"
            icon={UserCheck}
            compact
          />
        }
      />
    </WireframeCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Duplicate Topic Checker (Coordinator)                                      */
/* -------------------------------------------------------------------------- */

export function DuplicateTopicPanel({ projects }: { projects: ProjectDto[] }) {
  const [titleQuery, setTitleQuery] = useState(projects[0]?.title ?? "");
  const [matches, setMatches] = useState<ProjectDto[] | null>(null);
  const [checking, setChecking] = useState(false);

  async function runCheck(queryTitle?: string) {
    const q = (queryTitle ?? titleQuery).trim();
    if (q.length < 3) {
      toast.error("Enter at least 3 characters to check topic similarity.");
      return;
    }
    setChecking(true);
    try {
      const found = await apiFetch<ProjectDto[]>(
        `/projects/duplicates?title=${encodeURIComponent(q)}`
      );
      setMatches(found);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to run duplicate check."
      );
    } finally {
      setChecking(false);
    }
  }

  return (
    <WireframeCard
      title="Duplicate check"
      subtitle="New topics compared with existing ones, similar ones flagged"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runCheck();
        }}
      >
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={titleQuery}
            onChange={(e) => setTitleQuery(e.target.value)}
            placeholder="Enter topic keywords or full title..."
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              type="submit"
              variant="default"
              size="sm"
              disabled={checking}
            >
              {checking ? <Spinner className="size-3.5" /> : <Search className="size-3.5" />}
              Scan Similarity
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>

      {projects.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {projects.slice(0, 5).map((p) => (
            <Button
              key={p.id}
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => {
                setTitleQuery(p.title);
                void runCheck(p.title);
              }}
            >
              Check: {p.title.slice(0, 28)}
              {p.title.length > 28 ? "…" : ""}
            </Button>
          ))}
        </div>
      )}

      {matches !== null && (
        <div className="pt-1">
          {matches.length === 0 ? (
            <Alert className="border-emerald-500/30 bg-emerald-500/5">
              <ShieldCheck className="size-4 text-emerald-600" />
              <AlertTitle className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Unique topic
              </AlertTitle>
              <AlertDescription className="text-xs text-emerald-700/90 dark:text-emerald-400/90">
                No overlapping topics found for &ldquo;{titleQuery.trim()}&rdquo;.
              </AlertDescription>
            </Alert>
          ) : (
            <ItemGroup className="rounded-lg border border-amber-500/40 bg-amber-500/5">
              {matches.map((m, idx) => (
                <React.Fragment key={m.id}>
                  <Item size="sm">
                    <ItemMedia variant="icon">
                      <AlertTriangle className="size-4 text-amber-500" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle className="text-xs">{m.title}</ItemTitle>
                      <ItemDescription className="text-xs">
                        Group: {m.group_name ?? "Assigned group"} ·{" "}
                        {m.domain ?? "General"}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <StatusBadge status={m.status} />
                    </ItemActions>
                  </Item>
                  {idx < matches.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </div>
      )}
    </WireframeCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Review Scheduler & HOD Schedule Approval                                   */
/* -------------------------------------------------------------------------- */

export function ReviewsSchedulePanel({
  reviews,
  projects,
  mode,
  onRefresh,
}: {
  reviews: ReviewDto[];
  projects: ProjectDto[];
  mode: "coordinator" | "hod" | "faculty" | "student";
  onRefresh: () => void | Promise<void>;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [title, setTitle] = useState("Mid-Term Jury Review");
  const [scheduledDate, setScheduledDate] = useState<Date | undefined>(
    () => new Date(Date.now() + 3 * 86400_000)
  );
  const [panel, setPanel] = useState(
    "Prof. Ananya Kulkarni, Prof. Suresh Patil"
  );
  const [room, setRoom] = useState("CSE-SemHall-201");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const targetProject = projectId || projects[0]?.id;
    if (!targetProject || !scheduledDate) {
      toast.error("Select a project and review date/time.");
      return;
    }
    setSaving(true);
    try {
      await workspaceApi.createReview({
        project_id: targetProject,
        title: title.trim(),
        scheduled_at: scheduledDate.toISOString(),
        panel: panel.trim(),
        room: room.trim(),
      });
      toast.success("Review slot scheduled.");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create review slot."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleApproveSchedule(id: string) {
    setBusyId(id);
    try {
      await workspaceApi.approveReview(id);
      toast.success("Review schedule approved and groups notified.");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to approve schedule."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleNotify(id: string) {
    setBusyId(id);
    try {
      const res = await workspaceApi.notifyReview(id);
      toast.success(`Sent review notification to ${res.notified} student(s).`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to notify group."
      );
    } finally {
      setBusyId(null);
    }
  }

  const columns: ColumnDef<ReviewDto>[] = [
    {
      accessorKey: "title",
      header: "Round / Project",
      cell: ({ row }) => (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium">
            <CalendarClock className="size-3.5 text-primary" />
            {row.original.title ?? "Project Review"}
          </div>
          <div className="text-xs text-muted-foreground">
            {row.original.project_title} ({row.original.group_name})
          </div>
        </div>
      ),
    },
    {
      accessorKey: "scheduled_at",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Date &amp; Time
          <ArrowUpDown className="ml-1.5 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-xs">
          {row.original.scheduled_at
            ? new Date(row.original.scheduled_at).toLocaleString()
            : "TBA"}
        </span>
      ),
    },
    {
      accessorKey: "panel",
      header: "Panel & Room",
      cell: ({ row }) => (
        <div className="text-xs">
          <div>{row.original.panel ?? "TBA"}</div>
          <div className="text-xs text-muted-foreground">
            Room: {row.original.room ?? "TBA"}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "approved_by_hod",
      header: "HOD Approval",
      cell: ({ row }) =>
        row.original.approved_by_hod ? (
          <Badge
            variant="outline"
            className="border-emerald-500/40 text-xs text-emerald-600"
          >
            Approved
          </Badge>
        ) : (
          <Badge variant="secondary" className="text-xs text-amber-600">
            Awaiting HOD
          </Badge>
        ),
    },
    ...(mode === "coordinator" || mode === "hod"
      ? [
          {
            id: "action",
            header: () => <div className="text-right">Action</div>,
            cell: ({ row }) => {
              const rv = row.original;
              return (
                <div className="flex justify-end gap-2">
                  {mode === "hod" && !rv.approved_by_hod && (
                    <Button
                      size="sm"
                      className="h-7 text-xs"
                      disabled={busyId === rv.id}
                      onClick={() => handleApproveSchedule(rv.id)}
                    >
                      {busyId === rv.id ? (
                        <Spinner className="mr-1 size-3" />
                      ) : (
                        <CheckCircle2 className="mr-1 size-3.5" />
                      )}
                      Approve Schedule
                    </Button>
                  )}
                  {mode === "coordinator" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={busyId === rv.id}
                      onClick={() => handleNotify(rv.id)}
                    >
                      {busyId === rv.id ? (
                        <Spinner className="mr-1 size-3" />
                      ) : (
                        <BellRing className="mr-1 size-3.5" />
                      )}
                      Notify Groups
                    </Button>
                  )}
                </div>
              );
            },
          } satisfies ColumnDef<ReviewDto>,
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      {mode === "coordinator" && (
        <WireframeCard
          title="Review scheduler"
          subtitle="Calendar of review rounds, panels, rooms — Create a slot and notify groups"
          highlighted
        >
          <form onSubmit={handleCreate}>
            <FieldGroup className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <Field className="md:col-span-3">
                <FieldLabel className="text-xs">Project</FieldLabel>
                <Autocomplete
                  size="sm"
                  value={projectId || projects[0]?.id || ""}
                  onValueChange={(val) => {
                    if (val) setProjectId(val);
                  }}
                  placeholder="Select project..."
                  searchPlaceholder="Search project..."
                  options={projects.map((p) => ({
                    value: p.id,
                    label: `${p.title}${p.group_name ? ` (${p.group_name})` : ""}`,
                  }))}
                />
              </Field>

              <Field className="md:col-span-2">
                <FieldLabel htmlFor="rev-title" className="text-xs">
                  Round Title
                </FieldLabel>
                <Input
                  id="rev-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-8 text-xs"
                  required
                />
              </Field>

              <Field className="md:col-span-3">
                <FieldLabel className="text-xs">Date &amp; Time</FieldLabel>
                <DateTimePicker
                  value={scheduledDate}
                  onChange={setScheduledDate}
                  className="h-8 text-xs"
                />
              </Field>

              <Field className="md:col-span-2">
                <FieldLabel htmlFor="rev-panel" className="text-xs">
                  Panel
                </FieldLabel>
                <Input
                  id="rev-panel"
                  value={panel}
                  onChange={(e) => setPanel(e.target.value)}
                  className="h-8 text-xs"
                  required
                />
              </Field>

              <Field className="md:col-span-2">
                <FieldLabel htmlFor="rev-room" className="text-xs">
                  Room &amp; Schedule
                </FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="rev-room"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    className="h-8 text-xs"
                    required
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="h-8 shrink-0 text-xs"
                    disabled={saving}
                  >
                    {saving && <Spinner className="mr-1 size-3" />}
                    Schedule
                  </Button>
                </div>
              </Field>
            </FieldGroup>
          </form>
        </WireframeCard>
      )}

      <WireframeCard
        title="Review schedule"
        subtitle={
          mode === "hod"
            ? "Upcoming review rounds and panels — Approve the schedule set by coordinator"
            : "Scheduled review rounds, panels, rooms, and HOD approval status"
        }
        metric={reviews.length}
      >
        <DataTable
          columns={columns}
          data={reviews}
          enableGlobalSearch
          searchPlaceholder="Search round, project, or room..."
          pageSize={8}
          emptyState={
            <EmptyState
              title="No review slots scheduled yet"
              icon={CalendarClock}
              compact
            />
          }
        />
      </WireframeCard>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Marks Pipeline (Faculty -> Coordinator -> HOD -> Principal -> Student)     */
/* -------------------------------------------------------------------------- */

const MARKS_PIPELINE_STEPS = [
  "Faculty Scoring",
  "Coordinator Compiled",
  "HOD Locked",
  "Principal Published",
];

export function MarksPipelinePanel({
  marks,
  mode,
  onRefresh,
}: {
  marks: ProjectMarksDto[];
  mode: "faculty" | "coordinator" | "hod" | "principal" | "student";
  onRefresh: () => void | Promise<void>;
}) {
  const [selectedProjectId, setSelectedProjectId] = useState(
    marks[0]?.project_id ?? ""
  );
  const selectedEntry =
    marks.find((m) => m.project_id === selectedProjectId) ?? marks[0];

  const [scores, setScores] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    if (selectedEntry?.rubric) {
      for (const [k, maxPts] of Object.entries(selectedEntry.rubric.criteria)) {
        init[k] = Math.round(maxPts * 0.8);
      }
    }
    return init;
  });
  const [remarks, setRemarks] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    projectId: string;
    projectTitle: string;
    action: "lock" | "publish";
  } | null>(null);

  function selectProjectForScoring(pid: string) {
    setSelectedProjectId(pid);
    const entry = marks.find((m) => m.project_id === pid);
    if (entry?.rubric) {
      const existing = entry.evaluations[0]?.marks ?? {};
      const next: Record<string, number> = {};
      for (const [k, maxPts] of Object.entries(entry.rubric.criteria)) {
        next[k] = existing[k] ?? Math.round(maxPts * 0.8);
      }
      setScores(next);
    }
  }

  const resolvedScores = useMemo(() => {
    const criteria = selectedEntry?.rubric?.criteria ?? {
      Innovation: 25,
      Architecture: 25,
      Implementation: 30,
      Documentation: 20,
    };
    const existing = selectedEntry?.evaluations[0]?.marks ?? {};
    const out: Record<string, number> = {};
    for (const [k, maxPts] of Object.entries(criteria)) {
      out[k] = scores[k] ?? existing[k] ?? Math.round(maxPts * 0.8);
    }
    return out;
  }, [selectedEntry, scores]);

  const pipelineStage = useMemo(() => {
    if (marks.some((m) => Boolean(m.published_at))) return 3;
    if (marks.some((m) => m.locked_by_hod)) return 2;
    if (marks.some((m) => m.submitted_to_hod)) return 1;
    return 0;
  }, [marks]);

  async function handleSaveEvaluation(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEntry) return;
    setBusyId(selectedEntry.project_id);
    try {
      await workspaceApi.submitEvaluation({
        project_id: selectedEntry.project_id,
        rubric_id: selectedEntry.rubric?.id ?? null,
        marks: resolvedScores,
        remarks: remarks.trim() || undefined,
      });
      toast.success("Rubric marks saved.");
      setRemarks("");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save marks.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAction(
    projectId: string,
    action: "compile" | "lock" | "publish"
  ) {
    setBusyId(projectId);
    try {
      if (action === "compile") await workspaceApi.compileMarks(projectId);
      if (action === "lock") await workspaceApi.lockMarks(projectId);
      if (action === "publish") await workspaceApi.publishMarks(projectId);
      const msgs = {
        compile: "Compiled marks sent to HOD.",
        lock: "Marks verified and locked for Principal.",
        publish: "Results approved & published. Students notified.",
      };
      toast.success(msgs[action]);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  const headerMap = {
    faculty: {
      title: "Marks entry",
      sub: "Score each group with the department rubric",
    },
    coordinator: {
      title: "Marks compilation",
      sub: "Faculty marks per group, missing ones, send to HOD",
    },
    hod: {
      title: "Marks to lock",
      sub: "Compiled marks: verify, then lock for the principal",
    },
    principal: {
      title: "Publish results",
      sub: "List of locked marks — Review, approve, publish — Students are notified",
    },
    student: {
      title: "Reviews and marks",
      sub: "Marks become visible once locked by HOD and published by Principal",
    },
  }[mode];

  const columns: ColumnDef<ProjectMarksDto>[] = [
    {
      accessorKey: "project_title",
      header: "Project / Group",
      cell: ({ row }) => (
        <div>
          <div className="text-xs font-medium">{row.original.project_title}</div>
          <div className="text-xs text-muted-foreground">
            {row.original.group_name}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "department_name",
      header: "Department",
      cell: ({ row }) => (
        <span className="text-xs">{row.original.department_name ?? "—"}</span>
      ),
    },
    {
      accessorKey: "total_marks",
      header: "Score & Grade",
      cell: ({ row }) => {
        const m = row.original;
        if (!m.marks_visible) {
          return (
            <Badge variant="secondary" className="text-xs">
              Pending Publication
            </Badge>
          );
        }
        if (m.total_marks !== null && m.total_marks !== undefined) {
          return (
            <span className="text-xs font-semibold tabular-nums">
              {m.total_marks}/100 ({m.grade ?? "—"})
            </span>
          );
        }
        return (
          <Badge
            variant="outline"
            className="border-amber-500/40 text-xs text-amber-600"
          >
            Missing guide marks
          </Badge>
        );
      },
    },
    {
      id: "workflow_stage",
      header: "Workflow Stage",
      cell: ({ row }) => {
        const m = row.original;
        if (m.published_at) {
          return (
            <Badge variant="default" className="bg-emerald-600 text-xs">
              Published
            </Badge>
          );
        }
        if (m.locked_by_hod) {
          return (
            <Badge
              variant="outline"
              className="border-blue-500 text-xs text-blue-600"
            >
              Locked by HOD
            </Badge>
          );
        }
        if (m.submitted_to_hod) {
          return (
            <Badge variant="secondary" className="text-xs">
              Submitted to HOD
            </Badge>
          );
        }
        return <StatusBadge status={m.project_status} />;
      },
    },
    ...(mode !== "student"
      ? [
          {
            id: "action",
            header: () => <div className="text-right">Action</div>,
            cell: ({ row }) => {
              const m = row.original;
              return (
                <div className="flex justify-end gap-1.5">
                  {mode === "coordinator" &&
                    m.total_marks !== null &&
                    !m.submitted_to_hod &&
                    !m.locked_by_hod && (
                      <Button
                        size="sm"
                        className="h-7 text-xs"
                        disabled={busyId === m.project_id}
                        onClick={() => handleAction(m.project_id, "compile")}
                      >
                        {busyId === m.project_id ? (
                          <Spinner className="mr-1 size-3" />
                        ) : (
                          <Send className="mr-1 size-3.5" />
                        )}
                        Send to HOD
                      </Button>
                    )}
                  {mode === "hod" && m.total_marks !== null && !m.locked_by_hod && (
                    <Button
                      size="sm"
                      className="h-7 text-xs"
                      disabled={busyId === m.project_id}
                      onClick={() =>
                        setConfirmAction({
                          projectId: m.project_id,
                          projectTitle: m.project_title,
                          action: "lock",
                        })
                      }
                    >
                      <Lock className="mr-1 size-3.5" />
                      Lock for Principal
                    </Button>
                  )}
                  {mode === "principal" && m.locked_by_hod && !m.published_at && (
                    <Button
                      size="sm"
                      className="h-7 bg-blue-600 text-xs text-white hover:bg-blue-700"
                      disabled={busyId === m.project_id}
                      onClick={() =>
                        setConfirmAction({
                          projectId: m.project_id,
                          projectTitle: m.project_title,
                          action: "publish",
                        })
                      }
                    >
                      <CheckCircle2 className="mr-1 size-3.5" />
                      Approve &amp; Publish
                    </Button>
                  )}
                  {mode === "faculty" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => selectProjectForScoring(m.project_id)}
                    >
                      Score
                    </Button>
                  )}
                </div>
              );
            },
          } satisfies ColumnDef<ProjectMarksDto>,
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <WireframeCard
        title="Evaluation Governance Pipeline"
        subtitle="4-stage sign-off before marks become visible to students"
      >
        <Stepper steps={MARKS_PIPELINE_STEPS} value={pipelineStage} />
      </WireframeCard>

      {mode === "faculty" && selectedEntry && (
        <WireframeCard
          title="Score group with department rubric"
          subtitle={`${selectedEntry.group_name} — ${selectedEntry.project_title}`}
          highlighted
        >
          <form onSubmit={handleSaveEvaluation}>
            <FieldGroup className="gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel className="text-xs">
                    Select Project / Group
                  </FieldLabel>
                  <Select
                    value={selectedEntry.project_id}
                    onValueChange={selectProjectForScoring}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {marks.map((m) => (
                        <SelectItem key={m.project_id} value={m.project_id}>
                          {m.group_name} — {m.project_title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="eval-remarks" className="text-xs">
                    Evaluation Remarks
                  </FieldLabel>
                  <Input
                    id="eval-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Optional examiner remarks..."
                    className="h-8 text-xs"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(
                  selectedEntry.rubric?.criteria ?? {
                    Innovation: 25,
                    Architecture: 25,
                    Implementation: 30,
                    Documentation: 20,
                  }
                ).map(([criterion, maxPts]) => (
                  <Field key={criterion} className="rounded-lg border p-2.5">
                    <FieldLabel className="text-xs font-medium">
                      {criterion}
                    </FieldLabel>
                    <InputGroup className="h-8">
                      <InputGroupInput
                        type="number"
                        min={0}
                        max={maxPts}
                        value={resolvedScores[criterion] ?? 0}
                        onChange={(e) =>
                          setScores((prev) => ({
                            ...prev,
                            [criterion]: Math.min(
                              maxPts,
                              Math.max(0, Number(e.target.value) || 0)
                            ),
                          }))
                        }
                        className="text-xs tabular-nums"
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupText className="text-xs tabular-nums">
                          / {maxPts}
                        </InputGroupText>
                      </InputGroupAddon>
                    </InputGroup>
                  </Field>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline" className="font-mono text-xs tabular-nums">
                  Total:{" "}
                  {Object.values(resolvedScores).reduce((sum, v) => sum + v, 0)} /{" "}
                  {Object.values(
                    selectedEntry.rubric?.criteria ?? {
                      Innovation: 25,
                      Architecture: 25,
                      Implementation: 30,
                      Documentation: 20,
                    }
                  ).reduce((sum, v) => sum + v, 0)}
                </Badge>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    busyId === selectedEntry.project_id ||
                    selectedEntry.locked_by_hod
                  }
                >
                  {busyId === selectedEntry.project_id && (
                    <Spinner className="mr-1.5 size-3.5" />
                  )}
                  {selectedEntry.locked_by_hod
                    ? "Locked by HOD"
                    : "Save Rubric Evaluation"}
                </Button>
              </div>
            </FieldGroup>
          </form>
        </WireframeCard>
      )}

      <WireframeCard
        title={headerMap.title}
        subtitle={headerMap.sub}
        metric={marks.length}
        highlighted={mode === "principal"}
      >
        <DataTable
          columns={columns}
          data={marks}
          enableGlobalSearch
          searchPlaceholder="Filter project, group, or department..."
          pageSize={10}
          emptyState={
            <EmptyState title="No evaluation records found." compact />
          }
        />
      </WireframeCard>

      <ConfirmationDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={
          confirmAction?.action === "lock"
            ? "Lock Marks for Principal Review?"
            : "Approve and Publish Final Results?"
        }
        description={
          confirmAction?.action === "lock"
            ? `Locking marks for "${confirmAction.projectTitle}" prevents further faculty edits and queues it for Principal publication.`
            : `Publishing results for "${confirmAction?.projectTitle}" makes marks and grades immediately visible to students and triggers notifications.`
        }
        confirmLabel={
          confirmAction?.action === "lock" ? "Lock Marks" : "Publish Results"
        }
        loading={Boolean(busyId)}
        onConfirm={async () => {
          if (confirmAction) {
            await handleAction(confirmAction.projectId, confirmAction.action);
          }
        }}
      />
    </div>
  );
}
