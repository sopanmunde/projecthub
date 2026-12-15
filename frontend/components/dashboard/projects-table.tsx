"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowUpDown,
  CheckCircle2,
  Eye,
  FileText,
  FolderKanban,
  Lock,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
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
import { DataTable } from "@/components/ui/data-table";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmationDialog } from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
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
        <div className="flex items-center gap-3 max-w-[300px]">
          <SquircleIcon icon={FolderKanban} tone="blue" size="sm" />
          <div className="min-w-0">
            <div className="truncate font-medium">{row.original.title}</div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="truncate">{row.original.domain || "General"}</span>
              {row.original.visibility && (
                <Badge
                  variant="outline"
                  className={
                    row.original.visibility === "PUBLIC"
                      ? "h-4 px-1.5 text-[10px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      : "h-4 px-1.5 text-[10px] bg-amber-500/10 text-amber-500 border-amber-500/20"
                  }
                >
                  {row.original.visibility}
                </Badge>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "group_name",
      header: "Group",
      cell: ({ row }) => (
        <div className="flex items-center gap-2 text-sm font-medium">
          <Users className="size-3.5 text-muted-foreground" />
          <span>{row.original.group_name ?? "—"}</span>
        </div>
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

  function exportCsv() {
    const headers = ["Title", "Group", "Domain", "Visibility", "Status", "Updated"];
    const rows = filteredData.map((p) =>
      [
        `"${p.title.replace(/"/g, '""')}"`,
        `"${(p.group_name ?? "").replace(/"/g, '""')}"`,
        `"${(p.domain ?? "").replace(/"/g, '""')}"`,
        p.visibility ?? "PRIVATE",
        p.status,
        new Date(p.updated_at).toLocaleDateString(),
      ].join(",")
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-proposals.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <div className="flex items-center gap-3">
          <SquircleIcon icon={FileText} tone="emerald" size="sm" />
          <div>
            <CardTitle className="text-base font-semibold">
              Project Proposals &amp; Review Ledger
            </CardTitle>
            <CardDescription>
              Filter, inspect abstracts, preview PDFs, and review proposals
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <DataTable
          columns={columns}
          data={filteredData}
          enableGlobalSearch
          enableRowSelection
          enableColumnVisibility
          onExportCsv={exportCsv}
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

      <Sheet
        open={Boolean(selectedProject)}
        onOpenChange={(open) => !open && setSelectedProject(null)}
      >
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle className="text-base">{selectedProject?.title}</SheetTitle>
            <SheetDescription className="text-xs">
              Group: {selectedProject?.group_name ?? "—"} · Domain: {selectedProject?.domain ?? "—"}
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="flex-1 px-6 py-4">
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl border bg-muted/30 p-3">
                <div className="flex items-center gap-2.5">
                  <SquircleIcon icon={FileText} tone="emerald" size="sm" />
                  <span className="text-xs font-medium">{selectedProject?.visibility ?? "PRIVATE"}</span>
                </div>
                {selectedProject && <StatusBadge status={selectedProject.status} />}
              </div>
              <div>
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Submitted Abstract</h4>
                <p className="whitespace-pre-wrap rounded-xl border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
                  {selectedProject?.abstract}
                </p>
              </div>
              {selectedProject && (
                <div className="flex items-center justify-between rounded-xl border p-3">
                  <span className="text-xs font-medium">Proposal PDF</span>
                  <PdfPreviewDialog
                    projectId={selectedProject.id}
                    projectTitle={selectedProject.title}
                    fileName={selectedProject.pdf_file_name}
                    fileSize={selectedProject.pdf_file_size}
                  />
                </div>
              )}
            </div>
          </ScrollArea>
          <SheetFooter className="border-t px-6 py-4">
            <Button variant="outline" onClick={() => setSelectedProject(null)}>Close</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => !open && setReviewTarget(null)}
      >
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle className="text-base">Review Proposal</SheetTitle>
            <SheetDescription className="text-xs">{reviewTarget?.title}</SheetDescription>
          </SheetHeader>
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
            {reviewTarget && (
              <div className="flex items-center justify-between rounded-xl border bg-muted/30 p-3">
                <span className="text-xs font-medium">{reviewTarget.group_name ?? "Group"}</span>
                <PdfPreviewDialog
                  projectId={reviewTarget.id}
                  projectTitle={reviewTarget.title}
                  fileName={reviewTarget.pdf_file_name}
                  fileSize={reviewTarget.pdf_file_size}
                />
              </div>
            )}
            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel className="text-xs">Decision Status</FieldLabel>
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
                <FieldLabel htmlFor="review-notes" className="text-xs">Reviewer Notes</FieldLabel>
                <Textarea
                  id="review-notes"
                  placeholder="Provide feedback or approval comments for the student group..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  rows={5}
                />
              </Field>
            </FieldGroup>
          </div>
          <SheetFooter className="border-t px-6 py-4 sm:flex-row sm:justify-end sm:gap-2">
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleReviewSave} disabled={savingReview}>
              {savingReview && <Spinner className="mr-2 size-4" />}
              Save changes
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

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
