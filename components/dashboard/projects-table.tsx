"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Send,
} from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, type ProjectDto } from "@/lib/backend-client";
import type { UserRole } from "@/lib/rbac";

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-muted text-muted-foreground" },
  SUBMITTED: { label: "Submitted", className: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  UNDER_GUIDE_REVIEW: { label: "Guide Review", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  CHANGES_REQUESTED: { label: "Changes Requested", className: "bg-rose-500/15 text-rose-600 dark:text-rose-400" },
  HOD_REVIEW: { label: "HOD Review", className: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  APPROVED: { label: "Approved", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  IN_PROGRESS: { label: "In Progress", className: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400" },
  REVIEW_SCHEDULED: { label: "Review Scheduled", className: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400" },
  EVALUATED: { label: "Evaluated", className: "bg-teal-500/15 text-teal-600 dark:text-teal-400" },
  LOCKED: { label: "Locked", className: "bg-orange-500/15 text-orange-600 dark:text-orange-400" },
  PUBLISHED: { label: "Published", className: "bg-green-500/15 text-green-600 dark:text-green-400" },
  CLOSED: { label: "Closed", className: "bg-slate-500/15 text-slate-600 dark:text-slate-400" },
};

interface ProjectsTableProps {
  projects: ProjectDto[];
  role: UserRole;
  onRefresh: () => void | Promise<void>;
}

export function ProjectsTable({ projects, role, onRefresh }: ProjectsTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [selectedProject, setSelectedProject] = useState<ProjectDto | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ProjectDto | null>(null);
  const [reviewStatus, setReviewStatus] = useState<string>("APPROVED");
  const [reviewNotes, setReviewNotes] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [savingReview, setSavingReview] = useState(false);

  const canReview = role === "FACULTY" || role === "PRINCIPAL" || role === "ADMIN";
  const canSubmit = role === "STUDENT" || role === "ADMIN";

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesStatus = statusFilter === "ALL" || project.status === statusFilter;
      const matchesQuery =
        !q ||
        project.title.toLowerCase().includes(q) ||
        (project.group_name ?? "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [projects, search, statusFilter]);

  async function handleSubmitProject(projectId: string) {
    setSubmittingId(projectId);
    try {
      await apiFetch(`/projects/${projectId}/submit`, { method: "POST" });
      toast.success("Project proposal submitted for review.");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to submit project.");
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleReviewSave() {
    if (!reviewTarget) return;
    setSavingReview(true);
    try {
      await apiFetch(`/projects/${reviewTarget.id}/review`, {
        method: "POST",
        body: JSON.stringify({ status: reviewStatus, review_notes: reviewNotes }),
      });
      toast.success(`Project marked as ${(STATUS_STYLE[reviewStatus]?.label ?? reviewStatus)}.`);
      setReviewTarget(null);
      setReviewNotes("");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save review.");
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
          <div className="font-medium truncate">{row.original.title}</div>
          <div className="text-xs text-muted-foreground truncate">
            {row.original.domain || "No domain"}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "group_name",
      header: "Group",
      cell: ({ row }) => (
        <span className="text-sm font-medium">{row.original.group_name ?? "—"}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const badge = STATUS_STYLE[row.original.status];
        return (
          <Badge variant="secondary" className={badge.className}>
            {badge.label}
          </Badge>
        );
      },
    },
    {
      accessorKey: "reviewer_name",
      header: "Reviewer",
      cell: () => (
        <span className="text-xs text-muted-foreground">
          {"—"}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const proj = row.original;
        return (
          <div className="flex justify-end gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedProject(proj)}
              title="Inspect abstract & AI report"
            >
              <Eye className="size-4" />
            </Button>
            {canSubmit &&
              (proj.status === "DRAFT" || proj.status === "CHANGES_REQUESTED") && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={submittingId === proj.id}
                  onClick={() => handleSubmitProject(proj.id)}
                >
                  {submittingId === proj.id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Send className="mr-1 size-3.5" />
                  )}
                  Submit
                </Button>
              )}
            {canReview && (
              <Button
                size="sm"
                onClick={() => {
                  setReviewTarget(proj);
                  setReviewStatus(proj.status || "APPROVED");
                  setReviewNotes("");
                }}
              >
                <CheckCircle2 className="mr-1 size-3.5" />
                Review
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  return (
    <Card className="shadow-xs">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <FileText className="size-4 text-primary" />
            Project Proposals & Review Ledger
          </CardTitle>
          <CardDescription>
            Filter, inspect AI originality reports, submit drafts, and approve proposals
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Search title or group..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-52"
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-40">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="SUBMITTED">Submitted</SelectItem>
              <SelectItem value="UNDER_REVIEW">Under Review</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REVISION_REQUESTED">Revision Requested</SelectItem>
            </SelectContent>
          </Select>
          {role === "STUDENT" && (
            <Button size="sm" asChild>
              <Link href="/appform">Manage in Form</Link>
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                    No matching project proposals found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Showing {table.getRowModel().rows.length} of {filteredData.length} proposals
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Next
            </Button>
          </div>
        </div>
      </CardContent>

      <Dialog open={Boolean(selectedProject)} onOpenChange={(open) => !open && setSelectedProject(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedProject?.title}</DialogTitle>
            <DialogDescription>
              Group: {selectedProject?.group_name ?? "—"} · Document:{" "}
              {selectedProject?.domain ?? "—"}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="space-y-4 text-sm">
              <div>
                <h4 className="font-semibold mb-1">Submitted Abstract</h4>
                <p className="text-muted-foreground whitespace-pre-wrap rounded-md border p-3 bg-muted/20">
                  {selectedProject?.abstract}
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-1">Status</h4>
                <p className="text-muted-foreground">{selectedProject?.status}</p>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reviewTarget)} onOpenChange={(open) => !open && setReviewTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Proposal</DialogTitle>
            <DialogDescription>{reviewTarget?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Decision Status</Label>
              <Select
                value={reviewStatus}
                onValueChange={(val) => setReviewStatus(val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UNDER_GUIDE_REVIEW">Under Guide Review</SelectItem>
                  <SelectItem value="CHANGES_REQUESTED">Request Changes</SelectItem>
                  <SelectItem value="HOD_REVIEW">Send to HOD</SelectItem>
                  <SelectItem value="APPROVED">Approve</SelectItem>
                  <SelectItem value="LOCKED">Lock</SelectItem>
                  <SelectItem value="PUBLISHED">Publish</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-notes">Reviewer Notes</Label>
              <Textarea
                id="review-notes"
                placeholder="Provide feedback or approval comments for the student group..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleReviewSave} disabled={savingReview}>
              {savingReview && <Loader2 className="mr-2 size-4 animate-spin" />}
              Save Verdict
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
