"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowUpDown,
  CheckCircle2,
  Eye,
  FileText,
  Lock,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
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
import { ConfirmationDialog } from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { apiFetch, type ProjectDto } from "@/lib/backend-client";
import { hasAnyRole, type UserRole } from "@/lib/rbac";

interface ProjectsTableProps {
  projects: ProjectDto[];
  roles: UserRole[];
  onRefresh: () => void | Promise<void>;
}

interface ReviewOption {
  value: string;
  label: string;
}

export function ProjectsTable({
  projects,
  roles,
  onRefresh,
}: ProjectsTableProps) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [selectedProject, setSelectedProject] = useState<ProjectDto | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ProjectDto | null>(null);
  const [lockTarget, setLockTarget] = useState<ProjectDto | null>(null);
  const [reviewStatus, setReviewStatus] = useState<string>("APPROVED");
  const [reviewNotes, setReviewNotes] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [lockingId, setLockingId] = useState<string | null>(null);
  const [savingReview, setSavingReview] = useState(false);

  const canSubmit = hasAnyRole(roles, ["STUDENT"]);
  const isHod = hasAnyRole(roles, ["HOD"]);
  const isFaculty = hasAnyRole(roles, ["FACULTY"]);
  const isPrincipal = hasAnyRole(roles, ["PRINCIPAL"]);

  function getReviewOptions(project: ProjectDto): ReviewOption[] {
    if (isHod && project.status === "HOD_REVIEW") {
      return [
        { value: "APPROVED", label: "Approve" },
        { value: "CHANGES_REQUESTED", label: "Request Changes" },
      ];
    }
    if (
      isFaculty &&
      (project.status === "SUBMITTED" || project.status === "UNDER_GUIDE_REVIEW")
    ) {
      return [
        { value: "UNDER_GUIDE_REVIEW", label: "Under Guide Review" },
        { value: "CHANGES_REQUESTED", label: "Request Changes" },
        { value: "HOD_REVIEW", label: "Send to HOD" },
      ];
    }
    if (isPrincipal && project.status === "LOCKED") {
      return [{ value: "PUBLISHED", label: "Publish" }];
    }
    return [];
  }

  const activeReviewOptions = reviewTarget ? getReviewOptions(reviewTarget) : [];

  const filteredData = useMemo(() => {
    if (statusFilter === "ALL") return projects;
    return projects.filter((project) => project.status === statusFilter);
  }, [projects, statusFilter]);

  async function handleSubmitProject(projectId: string) {
    setSubmittingId(projectId);
    try {
      await apiFetch(`/projects/${projectId}/submit`, { method: "POST" });
      toast.success("Project proposal submitted for review.");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to submit project."
      );
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleLockProject(projectId: string) {
    setLockingId(projectId);
    try {
      await apiFetch(`/projects/${projectId}/lock`, { method: "POST" });
      toast.success("Project locked and ready for publication.");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to lock project."
      );
    } finally {
      setLockingId(null);
    }
  }

  async function handleReviewSave() {
    if (!reviewTarget) return;
    setSavingReview(true);
    try {
      await apiFetch(`/projects/${reviewTarget.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          status: reviewStatus,
          review_notes: reviewNotes,
        }),
      });
      toast.success(`Project marked as ${reviewStatus.replace(/_/g, " ")}.`);
      setReviewTarget(null);
      setReviewNotes("");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save review."
      );
    } finally {
      setSavingReview(false);
    }
  }

  const columns: ColumnDef<ProjectDto>[] = [
    {
      accessorKey: "title",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Project Title
          <ArrowUpDown className="ml-1.5 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="max-w-[280px]">
          <div className="truncate font-medium">{row.original.title}</div>
          <div className="truncate text-xs text-muted-foreground">
            {row.original.domain || "No domain"}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "group_name",
      header: "Group",
      cell: ({ row }) => (
        <span className="text-sm font-medium">
          {row.original.group_name ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "updated_at",
      header: "Updated",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.updated_at
            ? new Date(row.original.updated_at).toLocaleDateString()
            : "—"}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const proj = row.original;
        const options = getReviewOptions(proj);
        return (
          <div className="flex justify-end gap-1.5">
            <ButtonGroup>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5"
                onClick={() => setSelectedProject(proj)}
                title="Inspect abstract & status"
              >
                <Eye className="size-3.5" />
              </Button>
              {canSubmit &&
                (proj.status === "DRAFT" ||
                  proj.status === "CHANGES_REQUESTED") && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    disabled={submittingId === proj.id}
                    onClick={() => handleSubmitProject(proj.id)}
                  >
                    {submittingId === proj.id ? (
                      <Spinner className="mr-1 size-3.5" />
                    ) : (
                      <Send className="mr-1 size-3.5" />
                    )}
                    Submit
                  </Button>
                )}
              {options.length > 0 && (
                <Button
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => {
                    setReviewTarget(proj);
                    setReviewStatus(options[0].value);
                    setReviewNotes("");
                  }}
                >
                  <CheckCircle2 className="mr-1 size-3.5" />
                  Review
                </Button>
              )}
              {isHod && proj.status === "APPROVED" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  disabled={lockingId === proj.id}
                  onClick={() => setLockTarget(proj)}
                >
                  {lockingId === proj.id ? (
                    <Spinner className="mr-1 size-3.5" />
                  ) : (
                    <Lock className="mr-1 size-3.5" />
                  )}
                  Lock
                </Button>
              )}
            </ButtonGroup>
          </div>
        );
      },
    },
  ];

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <FileText className="size-4 text-primary" />
          Project Proposals &amp; Review Ledger
        </CardTitle>
        <CardDescription>
          Filter, inspect abstracts, submit drafts, and approve proposals
        </CardDescription>
      </CardHeader>

      <CardContent>
        <DataTable
          columns={columns}
          data={filteredData}
          enableGlobalSearch
          searchPlaceholder="Search title, domain, or group..."
          pageSize={10}
          emptyState={
            <EmptyState
              title="No matching project proposals found"
              icon={FileText}
              compact
            />
          }
          toolbar={
            <>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-44 text-xs">
                  <SelectValue placeholder="Filter status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="SUBMITTED">Submitted</SelectItem>
                  <SelectItem value="UNDER_GUIDE_REVIEW">
                    Under Guide Review
                  </SelectItem>
                  <SelectItem value="CHANGES_REQUESTED">
                    Changes Requested
                  </SelectItem>
                  <SelectItem value="HOD_REVIEW">HOD Review</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="LOCKED">Locked</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                </SelectContent>
              </Select>
              {canSubmit && (
                <Button size="sm" asChild>
                  <Link href="/appform">Manage in Form</Link>
                </Button>
              )}
            </>
          }
        />
      </CardContent>

      <Dialog
        open={Boolean(selectedProject)}
        onOpenChange={(open) => !open && setSelectedProject(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedProject?.title}</DialogTitle>
            <DialogDescription>
              Group: {selectedProject?.group_name ?? "—"} · Domain:{" "}
              {selectedProject?.domain ?? "—"}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="space-y-4 text-sm">
              <div>
                <h4 className="mb-1 font-semibold">Submitted Abstract</h4>
                <p className="whitespace-pre-wrap rounded-md border bg-muted/20 p-3 text-muted-foreground">
                  {selectedProject?.abstract}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <h4 className="font-semibold">Status:</h4>
                {selectedProject && (
                  <StatusBadge status={selectedProject.status} />
                )}
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => !open && setReviewTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Proposal</DialogTitle>
            <DialogDescription>{reviewTarget?.title}</DialogDescription>
          </DialogHeader>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel>Decision Status</FieldLabel>
              <Select
                value={reviewStatus}
                onValueChange={(val) => setReviewStatus(val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activeReviewOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="review-notes">Reviewer Notes</FieldLabel>
              <Textarea
                id="review-notes"
                placeholder="Provide feedback or approval comments for the student group..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={4}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleReviewSave} disabled={savingReview}>
              {savingReview && <Spinner className="mr-2 size-4" />}
              Save Verdict
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(lockTarget)}
        onOpenChange={(open) => !open && setLockTarget(null)}
        title="Lock Approved Proposal?"
        description={`Locking "${lockTarget?.title}" freezes the proposal for Principal publication.`}
        confirmLabel="Lock Proposal"
        loading={Boolean(lockingId)}
        onConfirm={async () => {
          if (lockTarget) {
            await handleLockProject(lockTarget.id);
          }
        }}
      />
    </Card>
  );
}
