"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Pencil,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable } from "@/components/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { EditCountdownBadge } from "@/components/dashboard/shared/edit-countdown-badge";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { TableSummaryCards } from "@/components/dashboard/shared/table-summary-cards";
import { cpmsApi, registrationApi, type FacultyGuideDto, type GroupDto, type GuideAutoAssignSuggestionDto } from "@/lib/backend-client";

interface CoordinatorGroupsPanelProps {
  groups: GroupDto[];
  facultyGuides: FacultyGuideDto[];
  onRefresh: () => void;
}

export function CoordinatorGroupsPanel({ groups, facultyGuides, onRefresh }: CoordinatorGroupsPanelProps) {
  const [stageFilter, setStageFilter] = React.useState("all");
  const [decisionFilter, setDecisionFilter] = React.useState("all");
  const [sectionFilter, setSectionFilter] = React.useState("all");

  // Unified Slide-Over Sheet state (Image 8 pattern)
  const [activeGroup, setActiveGroup] = React.useState<GroupDto | null>(null);
  const [activeTab, setActiveTab] = React.useState<"proposal" | "guide" | "deadline">("proposal");
  const [selectedPropId, setSelectedPropId] = React.useState("");
  const [selectComment, setSelectComment] = React.useState("");
  const [guideFacultyId, setGuideFacultyId] = React.useState("");
  const [guideReason, setGuideReason] = React.useState("");
  const [newDeadline, setNewDeadline] = React.useState("");
  const [reopenEdit, setReopenEdit] = React.useState(true);
  const [deadlineReason, setDeadlineReason] = React.useState("");
  const [suggestOpen, setSuggestOpen] = React.useState(false);
  const [suggestions, setSuggestions] = React.useState<GuideAutoAssignSuggestionDto[]>([]);
  const [suggestBusy, setSuggestBusy] = React.useState(false);
  const [checklist, setChecklist] = React.useState({
    clarity: false,
    feasibility: false,
    pdfComplete: false,
    noDuplicate: false,
  });

  async function handleAutoSuggest() {
    setSuggestBusy(true);
    try {
      const list = await cpmsApi.autoAssignSuggest([]);
      setSuggestions(list);
      setSuggestOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate suggestions.");
    } finally {
      setSuggestBusy(false);
    }
  }

  async function handleConfirmSuggestion(item: GuideAutoAssignSuggestionDto) {
    if (!item.suggested_faculty_id) return;
    try {
      await registrationApi.assignGuide(item.group_id, {
        faculty_id: item.suggested_faculty_id,
        is_primary: true,
        reason: item.reason,
      });
      toast.success(`Confirmed ${item.suggested_faculty_name} for ${item.group_name}.`);
      setSuggestions((prev) => prev.filter((s) => s.group_id !== item.group_id));
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to confirm guide.");
    }
  }
  const [busy, setBusy] = React.useState(false);

  const filtered = React.useMemo(() => {
    return groups.filter((g) => {
      if (stageFilter !== "all" && g.workflow_stage !== stageFilter) return false;
      if (decisionFilter !== "all" && g.final_decision !== decisionFilter) return false;
      if (sectionFilter !== "all" && g.section !== sectionFilter) return false;
      return true;
    });
  }, [groups, stageFilter, decisionFilter, sectionFilter]);

  function openSheet(g: GroupDto, tab: "proposal" | "guide" | "deadline" = "proposal") {
    const primaryGuide = g.guide_allocations?.find((a) => a.is_primary) ?? g.guide_allocations?.[0];
    setActiveGroup(g);
    setActiveTab(tab);
    setSelectedPropId(g.selected_proposal_id ?? g.projects[0]?.id ?? "");
    setSelectComment(g.coordinator_comments ?? "");
    setGuideFacultyId(primaryGuide?.faculty_id ?? g.guide_preferences?.[0]?.faculty_id ?? "");
    setGuideReason("");
    const dt = g.edit_deadline ? new Date(g.edit_deadline) : new Date(Date.now() + 48 * 3600_000);
    setNewDeadline(dt.toISOString().slice(0, 16));
    setDeadlineReason("");
  }

  async function handleSaveSheet() {
    if (!activeGroup) return;
    setBusy(true);
    try {
      if (activeTab === "proposal") {
        if (!selectedPropId) {
          toast.error("Select a proposal first.");
          return;
        }
        await registrationApi.selectProposal(activeGroup.id, {
          proposal_id: selectedPropId,
          comment: selectComment.trim() || undefined,
        });
        toast.success("Final proposal selected.");
      } else if (activeTab === "guide") {
        if (!guideFacultyId) {
          toast.error("Select a faculty guide.");
          return;
        }
        const existingPrimary = activeGroup.guide_allocations?.find((a) => a.is_primary);
        const isReassign = Boolean(existingPrimary && existingPrimary.faculty_id !== guideFacultyId);
        if (isReassign && !guideReason.trim()) {
          toast.error("Please enter a mandatory reason for guide reassignment.");
          return;
        }
        await registrationApi.assignGuide(activeGroup.id, {
          faculty_id: guideFacultyId,
          is_primary: true,
          reason: guideReason.trim() || undefined,
        });
        toast.success(isReassign ? "Faculty guide reassigned." : "Faculty guide assigned.");
      } else {
        if (!newDeadline || !deadlineReason.trim()) {
          toast.error("Provide a new deadline and reason.");
          return;
        }
        await registrationApi.updateDeadline(activeGroup.id, {
          edit_deadline: new Date(newDeadline).toISOString(),
          reopen: reopenEdit,
          reason: deadlineReason.trim(),
        });
        toast.success("Editing deadline updated.");
      }
      setActiveGroup(null);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save changes.");
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const headers = ["Registration ID", "Group Name", "Department", "Class", "Members", "Selected Proposal", "Guide", "Stage", "Decision"];
    const rows = filtered.map((g) => {
      const sel = g.projects.find((p) => p.is_selected || p.id === g.selected_proposal_id);
      const guide = g.guide_allocations?.find((a) => a.is_primary)?.faculty_name ?? "Unassigned";
      return [
        g.registration_id ?? g.join_code,
        `"${g.name.replace(/"/g, '""')}"`,
        `"${(g.department_name ?? "").replace(/"/g, '""')}"`,
        `${g.class_name ?? ""} ${g.section ?? ""}`.trim(),
        g.members.length,
        `"${(sel?.title ?? "Not selected").replace(/"/g, '""')}"`,
        `"${guide.replace(/"/g, '""')}"`,
        g.workflow_stage ?? g.status,
        g.final_decision ?? g.status,
      ].join(",");
    });
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "coordinator-groups.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const approvedCount = groups.filter((g) => g.final_decision === "Approved" || g.status === "APPROVED").length;
  const inReviewCount = groups.filter((g) => g.workflow_stage && g.workflow_stage !== "Draft" && g.final_decision === "Pending").length;
  const attentionCount = groups.filter((g) => (g.guide_allocations?.length ?? 0) === 0 || g.final_decision === "Changes Requested").length;

  const columns: ColumnDef<GroupDto>[] = [
    {
      accessorKey: "name",
      header: "Group & Academic",
      cell: ({ row }) => {
        const g = row.original;
        return (
          <div className="flex items-center gap-2.5">
            <SquircleIcon icon={Users} tone="blue" size="sm" />
            <div>
              <div className="text-xs font-semibold">{g.name}</div>
              <div className="font-mono text-[11px] text-muted-foreground">{g.registration_id ?? g.join_code}</div>
              <div className="text-[11px] text-muted-foreground">
                {g.department_name ?? "Dept"} · {g.class_name ?? "—"} {g.section ? `(${g.section})` : ""}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      id: "members",
      header: "Members",
      cell: ({ row }) => {
        const g = row.original;
        return (
          <div className="space-y-0.5 text-xs">
            <Badge variant="outline" className="text-[11px] tabular-nums">{g.members.length}/{g.max_members}</Badge>
            <div className="max-w-[140px] truncate text-[11px] text-muted-foreground">
              {g.members.map((m) => m.first_name).join(", ")}
            </div>
          </div>
        );
      },
    },
    {
      id: "proposals",
      header: "Proposals (1–3)",
      cell: ({ row }) => {
        const g = row.original;
        return g.projects.length === 0 ? (
          <span className="text-xs text-muted-foreground">None</span>
        ) : (
          <div className="space-y-1">
            {g.projects.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5 text-xs">
                <Badge variant={p.is_selected ? "default" : "outline"} className="text-[10px]">
                  #{p.preference_order ?? 1}{p.is_selected ? " ✓" : ""}
                </Badge>
                <span className="max-w-[150px] truncate font-medium">{p.title}</span>
                <PdfPreviewDialog projectId={p.id} projectTitle={p.title} fileName={p.pdf_file_name} fileSize={p.pdf_file_size} triggerLabel="PDF" />
              </div>
            ))}
          </div>
        );
      },
    },
    {
      id: "guide",
      header: "Faculty Guide",
      cell: ({ row }) => {
        const g = row.original;
        const primaryGuide = g.guide_allocations?.find((a) => a.is_primary) ?? g.guide_allocations?.[0];
        return (
          <div className="text-xs">
            <div className="font-medium">{primaryGuide?.faculty_name ?? "Unassigned"}</div>
            {g.guide_preferences && g.guide_preferences.length > 0 && (
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                Prefs: {g.guide_preferences.map((gp) => `${gp.preference_order}. ${gp.faculty_name?.split(" ")[0] ?? ""}`).join(" · ")}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: "stage",
      header: "Stage & Deadline",
      cell: ({ row }) => {
        const g = row.original;
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap gap-1">
              <Badge variant="secondary" className="text-[10px]">{g.workflow_stage ?? g.status}</Badge>
              <StatusBadge status={g.final_decision ?? g.status} />
            </div>
            <EditCountdownBadge editDeadline={g.edit_deadline} status={g.status} />
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right">Manage</div>,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              openSheet(row.original, "proposal");
            }}
          >
            <Pencil className="size-3.5" />
            Manage
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <TableSummaryCards
        items={[
          {
            title: "Approved Groups",
            value: approvedCount,
            subtitle: `${groups.length} total registered`,
            rightTop: `${groups.length ? Math.round((approvedCount / groups.length) * 100) : 0}% of cycle`,
            rightBottom: "On track",
            tone: "emerald",
            icon: CheckCircle2,
            trend: [{ value: 1 }, { value: 2 }, { value: Math.max(approvedCount, 1) }],
          },
          {
            title: "In Review Pipeline",
            value: inReviewCount,
            subtitle: "Submitted & under review",
            rightTop: "Active queue",
            rightBottom: "In progress",
            tone: "amber",
            icon: Clock,
            trend: [{ value: 2 }, { value: 3 }, { value: Math.max(inReviewCount, 1) }],
          },
          {
            title: "Needs Allocation",
            value: attentionCount,
            subtitle: "Missing guide or changes",
            rightTop: "Coordinator action",
            rightBottom: attentionCount > 0 ? "Action needed" : "All clear",
            tone: "rose",
            icon: AlertTriangle,
            trend: [{ value: Math.max(attentionCount, 1) }, { value: 2 }, { value: Math.max(attentionCount, 1) }],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        enableGlobalSearch
        enableRowSelection
        enableColumnVisibility
        onExportCsv={exportCsv}
        searchPlaceholder="Search group, ID, proposal..."
        onRowClick={(g) => openSheet(g, "proposal")}
        emptyState={<EmptyState title="No matching groups" compact />}
        toolbar={
          <>
            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="h-9 w-40 text-xs"><SelectValue placeholder="Stage" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stages</SelectItem>
                {["Draft", "Submitted", "Coordinator Review", "Guide Assigned", "Guide Review", "HOD Review", "Completed"].map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={decisionFilter} onValueChange={setDecisionFilter}>
              <SelectTrigger className="h-9 w-36 text-xs"><SelectValue placeholder="Decision" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Decisions</SelectItem>
                {["Pending", "Approved", "Rejected", "Changes Requested"].map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sectionFilter} onValueChange={setSectionFilter}>
              <SelectTrigger className="h-9 w-32 text-xs"><SelectValue placeholder="Section" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sections</SelectItem>
                {["A", "B", "C"].map((sec) => (
                  <SelectItem key={sec} value={sec}>Section {sec}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              disabled={suggestBusy}
              onClick={() => void handleAutoSuggest()}
            >
              <Sparkles className="mr-1.5 size-3.5 text-primary" />
              {suggestBusy ? "Calculating..." : "Equal-Load Suggest"}
            </Button>
          </>
        }
      />

      {/* Slide-Over Sheet (Image 8 pattern) */}
      <Sheet open={Boolean(activeGroup)} onOpenChange={(o) => !o && setActiveGroup(null)}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle className="text-base">Manage {activeGroup?.name}</SheetTitle>
            <SheetDescription className="text-xs">
              Select final proposal, assign or reassign Faculty Guide, or manage the editing window.
            </SheetDescription>
          </SheetHeader>

          {activeGroup && (
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div className="flex items-center justify-between rounded-xl border bg-muted/30 p-3">
                <div className="flex items-center gap-3">
                  <SquircleIcon icon={Users} tone="emerald" size="md" />
                  <div>
                    <p className="text-sm font-semibold">{activeGroup.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {activeGroup.registration_id ?? activeGroup.join_code} · {activeGroup.members.length} members
                    </p>
                  </div>
                </div>
                <StatusBadge status={activeGroup.final_decision ?? activeGroup.status} />
              </div>

              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "proposal" | "guide" | "deadline")}>
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="proposal" className="text-xs">Proposal</TabsTrigger>
                  <TabsTrigger value="guide" className="text-xs">Faculty Guide</TabsTrigger>
                  <TabsTrigger value="deadline" className="text-xs">Deadline</TabsTrigger>
                </TabsList>

                <TabsContent value="proposal" className="mt-4 space-y-3">
                  {activeGroup.projects.length === 0 ? (
                    <EmptyState title="No proposals submitted yet" compact />
                  ) : (
                    activeGroup.projects.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPropId(p.id)}
                        className={`cursor-pointer rounded-xl border p-3 transition-colors ${selectedPropId === p.id ? "border-primary bg-primary/5" : "hover:bg-muted/40"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[11px]">Pref #{p.preference_order ?? 1}</Badge>
                            <span className="text-xs font-semibold">{p.title}</span>
                          </div>
                          <PdfPreviewDialog projectId={p.id} projectTitle={p.title} fileName={p.pdf_file_name} fileSize={p.pdf_file_size} />
                        </div>
                        <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">{p.abstract}</p>
                      </div>
                    ))
                  )}
                  <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                    <p className="text-xs font-medium">Proposal Verification Checklist</p>
                    <div className="grid gap-2 sm:grid-cols-2 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <Checkbox checked={checklist.clarity} onCheckedChange={(v) => setChecklist((c) => ({ ...c, clarity: Boolean(v) }))} />
                        Title & abstract clear
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <Checkbox checked={checklist.feasibility} onCheckedChange={(v) => setChecklist((c) => ({ ...c, feasibility: Boolean(v) }))} />
                        Scope & feasibility verified
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <Checkbox checked={checklist.pdfComplete} onCheckedChange={(v) => setChecklist((c) => ({ ...c, pdfComplete: Boolean(v) }))} />
                        Proposal PDF complete
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <Checkbox checked={checklist.noDuplicate} onCheckedChange={(v) => setChecklist((c) => ({ ...c, noDuplicate: Boolean(v) }))} />
                        No duplicate conflict
                      </label>
                    </div>
                  </div>
                  <Field>
                    <FieldLabel className="text-xs">Coordinator Notes</FieldLabel>
                    <Textarea rows={3} value={selectComment} onChange={(e) => setSelectComment(e.target.value)} placeholder="Notes for group and faculty guide..." />
                  </Field>
                </TabsContent>

                <TabsContent value="guide" className="mt-4 space-y-3">
                  {activeGroup.guide_preferences && activeGroup.guide_preferences.length > 0 && (
                    <div className="rounded-lg border bg-muted/20 p-3 text-xs">
                      <p className="font-medium text-muted-foreground">Student Guide Preferences</p>
                      <p className="mt-1">
                        {activeGroup.guide_preferences.map((gp) => `#${gp.preference_order} ${gp.faculty_name}`).join(" · ")}
                      </p>
                    </div>
                  )}
                  <Field>
                    <FieldLabel className="text-xs">Assigned Faculty Guide</FieldLabel>
                    <Autocomplete
                      placeholder="Select faculty guide..."
                      searchPlaceholder="Search faculty..."
                      value={guideFacultyId}
                      onValueChange={setGuideFacultyId}
                      options={facultyGuides.map((f) => ({
                        value: f.id,
                        label: `${f.full_name} (${f.department_name ?? "Dept"} · ${f.assigned_groups_count}/${f.max_groups ?? 4} groups)`,
                      }))}
                    />
                  </Field>
                  <Field>
                    <FieldLabel className="text-xs">Reason (mandatory when reassigning)</FieldLabel>
                    <Textarea rows={3} value={guideReason} onChange={(e) => setGuideReason(e.target.value)} placeholder="Explain assignment or reassignment..." />
                  </Field>
                </TabsContent>

                <TabsContent value="deadline" className="mt-4 space-y-3">
                  <Field>
                    <FieldLabel className="text-xs">New Edit Deadline</FieldLabel>
                    <Input type="datetime-local" value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} />
                  </Field>
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <CalendarClock className="size-4 text-primary" />
                      Reopen Editing Window
                    </div>
                    <Switch checked={reopenEdit} onCheckedChange={setReopenEdit} />
                  </div>
                  <Field>
                    <FieldLabel className="text-xs">Audit Reason (mandatory)</FieldLabel>
                    <Textarea rows={3} value={deadlineReason} onChange={(e) => setDeadlineReason(e.target.value)} placeholder="Why is the editing window being modified?" />
                  </Field>
                </TabsContent>
              </Tabs>
            </div>
          )}

          <SheetFooter className="border-t px-6 py-4 sm:flex-row sm:justify-end sm:gap-2">
            <Button variant="outline" onClick={() => setActiveGroup(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => void handleSaveSheet()}>Save changes</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Dialog open={suggestOpen} onOpenChange={setSuggestOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Equal-Workload Guide Allocation Suggestions</DialogTitle>
            <DialogDescription>
              Suggestions balance current faculty workload, max group capacity, and student preferences. Confirm each allocation individually.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 space-y-2 overflow-y-auto py-2">
            {suggestions.length === 0 ? (
              <EmptyState title="No unassigned groups found" description="All scoped groups already have a primary Faculty Guide assigned." compact />
            ) : (
              suggestions.map((s) => (
                <div key={s.group_id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5 text-xs">
                    <p className="font-semibold text-sm">{s.group_name}</p>
                    <p className="text-muted-foreground">{s.reason}</p>
                  </div>
                  {s.suggested_faculty_id ? (
                    <Button size="sm" onClick={() => void handleConfirmSuggestion(s)}>
                      Confirm {s.suggested_faculty_name}
                    </Button>
                  ) : (
                    <Badge variant="destructive">No Capacity</Badge>
                  )}
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSuggestOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
