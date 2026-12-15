"use client";

import * as React from "react";
import { CalendarClock, CheckCircle2, FileCheck2, Search, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { EditCountdownBadge } from "@/components/dashboard/shared/edit-countdown-badge";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { registrationApi, type FacultyGuideDto, type GroupDto } from "@/lib/backend-client";

interface CoordinatorGroupsPanelProps {
  groups: GroupDto[];
  facultyGuides: FacultyGuideDto[];
  onRefresh: () => void;
}

export function CoordinatorGroupsPanel({ groups, facultyGuides, onRefresh }: CoordinatorGroupsPanelProps) {
  const [search, setSearch] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("all");
  const [decisionFilter, setDecisionFilter] = React.useState("all");
  const [sectionFilter, setSectionFilter] = React.useState("all");

  // Select Proposal Dialog
  const [selectGroup, setSelectGroup] = React.useState<GroupDto | null>(null);
  const [selectedPropId, setSelectedPropId] = React.useState("");
  const [selectComment, setSelectComment] = React.useState("");

  // Assign / Reassign Guide Dialog
  const [guideGroup, setGuideGroup] = React.useState<GroupDto | null>(null);
  const [guideFacultyId, setGuideFacultyId] = React.useState("");
  const [guideReason, setGuideReason] = React.useState("");

  // Deadline Dialog
  const [deadlineGroup, setDeadlineGroup] = React.useState<GroupDto | null>(null);
  const [newDeadline, setNewDeadline] = React.useState("");
  const [reopenEdit, setReopenEdit] = React.useState(true);
  const [deadlineReason, setDeadlineReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      if (stageFilter !== "all" && g.workflow_stage !== stageFilter) return false;
      if (decisionFilter !== "all" && g.final_decision !== decisionFilter) return false;
      if (sectionFilter !== "all" && g.section !== sectionFilter) return false;
      if (q) {
        const matchGroup = g.name.toLowerCase().includes(q) || (g.registration_id ?? "").toLowerCase().includes(q);
        const matchProp = g.projects.some((p) => p.title.toLowerCase().includes(q));
        if (!matchGroup && !matchProp) return false;
      }
      return true;
    });
  }, [groups, search, stageFilter, decisionFilter, sectionFilter]);

  async function handleSelectProposal() {
    if (!selectGroup || !selectedPropId) return;
    setBusy(true);
    try {
      await registrationApi.selectProposal(selectGroup.id, {
        proposal_id: selectedPropId,
        comment: selectComment.trim() || undefined,
      });
      toast.success("Final proposal selected.");
      setSelectGroup(null);
      setSelectComment("");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to select proposal.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignGuide() {
    if (!guideGroup || !guideFacultyId) return;
    const existingPrimary = guideGroup.guide_allocations?.find((a) => a.is_primary);
    const isReassign = Boolean(existingPrimary && existingPrimary.faculty_id !== guideFacultyId);
    if (isReassign && !guideReason.trim()) {
      toast.error("Please enter a mandatory reason for guide reassignment.");
      return;
    }
    setBusy(true);
    try {
      await registrationApi.assignGuide(guideGroup.id, {
        faculty_id: guideFacultyId,
        is_primary: true,
        reason: guideReason.trim() || undefined,
      });
      toast.success(isReassign ? "Faculty guide reassigned." : "Faculty guide assigned.");
      setGuideGroup(null);
      setGuideReason("");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to assign guide.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateDeadline() {
    if (!deadlineGroup || !newDeadline || !deadlineReason.trim()) {
      toast.error("Provide a new deadline and reason.");
      return;
    }
    setBusy(true);
    try {
      await registrationApi.updateDeadline(deadlineGroup.id, {
        edit_deadline: new Date(newDeadline).toISOString(),
        reopen: reopenEdit,
        reason: deadlineReason.trim(),
      });
      toast.success("Editing deadline updated.");
      setDeadlineGroup(null);
      setDeadlineReason("");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update deadline.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 gap-2 sm:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search group, ID, proposal..." className="pl-8 text-xs" />
          </div>
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="text-xs"><SelectValue placeholder="Workflow Stage" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stages</SelectItem>
              {["Draft", "Submitted", "Coordinator Review", "Guide Assigned", "Guide Review", "HOD Review", "Completed"].map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={decisionFilter} onValueChange={setDecisionFilter}>
            <SelectTrigger className="text-xs"><SelectValue placeholder="Final Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Decisions</SelectItem>
              {["Pending", "Approved", "Rejected", "Changes Requested"].map((d) => (
                <SelectItem key={d} value={d}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sectionFilter} onValueChange={setSectionFilter}>
            <SelectTrigger className="text-xs"><SelectValue placeholder="Section" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sections</SelectItem>
              {["A", "B", "C"].map((sec) => (
                <SelectItem key={sec} value={sec}>Section {sec}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Badge variant="secondary" className="text-xs">{filtered.length} groups</Badge>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No matching groups" compact />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Group &amp; Academic</TableHead>
                    <TableHead>Members</TableHead>
                    <TableHead>Proposals (1–3)</TableHead>
                    <TableHead>Guide Prefs &amp; Assigned</TableHead>
                    <TableHead>Stage &amp; Deadline</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((g) => {
                    const primaryGuide = g.guide_allocations?.find((a) => a.is_primary) ?? g.guide_allocations?.[0];
                    return (
                      <TableRow key={g.id}>
                        <TableCell>
                          <div className="text-xs font-semibold">{g.name}</div>
                          <div className="font-mono text-[11px] text-muted-foreground">{g.registration_id ?? g.join_code}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {g.department_name ?? "Dept"} · {g.class_name ?? "—"} {g.semester ? `Sem ${g.semester}` : ""} {g.section ? `(${g.section})` : ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="outline" className="text-[11px]">{g.members.length}/{g.max_members}</Badge>
                          <div className="mt-1 max-w-[160px] truncate text-[11px] text-muted-foreground">
                            {g.members.map((m) => m.first_name).join(", ")}
                          </div>
                        </TableCell>
                        <TableCell className="space-y-1">
                          {g.projects.length === 0 ? (
                            <span className="text-xs text-muted-foreground">None</span>
                          ) : (
                            g.projects.map((p) => (
                              <div key={p.id} className="flex items-center gap-1.5 text-xs">
                                <Badge variant={p.is_selected ? "default" : "outline"} className="text-[10px]">
                                  #{p.preference_order ?? 1}{p.is_selected ? " ✓" : ""}
                                </Badge>
                                <span className="max-w-[160px] truncate font-medium">{p.title}</span>
                                <PdfPreviewDialog projectId={p.id} projectTitle={p.title} fileName={p.pdf_file_name} fileSize={p.pdf_file_size} triggerLabel="PDF" />
                              </div>
                            ))
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium">{primaryGuide?.faculty_name ?? "Unassigned"}</div>
                          {g.guide_preferences && g.guide_preferences.length > 0 && (
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              Prefs: {g.guide_preferences.map((gp) => `${gp.preference_order}. ${gp.faculty_name?.split(" ")[0] ?? ""}`).join(" · ")}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="space-y-1">
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="secondary" className="text-[10px]">{g.workflow_stage ?? g.status}</Badge>
                            <StatusBadge status={g.final_decision ?? g.status} />
                          </div>
                          <EditCountdownBadge editDeadline={g.edit_deadline} status={g.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              disabled={g.projects.length === 0}
                              onClick={() => {
                                setSelectGroup(g);
                                setSelectedPropId(g.selected_proposal_id ?? g.projects[0]?.id ?? "");
                              }}
                            >
                              <FileCheck2 className="mr-1 size-3" /> Select
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => {
                                setGuideGroup(g);
                                setGuideFacultyId(primaryGuide?.faculty_id ?? g.guide_preferences?.[0]?.faculty_id ?? "");
                              }}
                            >
                              <UserCheck className="mr-1 size-3" /> {primaryGuide ? "Reassign" : "Assign"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs"
                              onClick={() => {
                                setDeadlineGroup(g);
                                const dt = new Date(Date.now() + 48 * 3600_000);
                                setNewDeadline(dt.toISOString().slice(0, 16));
                              }}
                            >
                              <CalendarClock className="mr-1 size-3" /> Deadline
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

      {/* Select Proposal Dialog */}
      <Dialog open={Boolean(selectGroup)} onOpenChange={(o) => !o && setSelectGroup(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Select Final Project Proposal — {selectGroup?.name}</DialogTitle>
            <DialogDescription className="text-xs">Choose exactly one proposal from the group&apos;s submitted preferences.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {selectGroup?.projects.map((p) => (
              <div
                key={p.id}
                onClick={() => setSelectedPropId(p.id)}
                className={`cursor-pointer rounded-lg border p-3 transition-colors ${selectedPropId === p.id ? "border-primary bg-primary/5" : "hover:bg-muted/40"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[11px]">Pref #{p.preference_order ?? 1}</Badge>
                    <span className="text-sm font-semibold">{p.title}</span>
                  </div>
                  <PdfPreviewDialog projectId={p.id} projectTitle={p.title} fileName={p.pdf_file_name} fileSize={p.pdf_file_size} />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">{p.abstract}</p>
              </div>
            ))}
            <Field>
              <FieldLabel className="text-xs">Coordinator Comment (optional)</FieldLabel>
              <Textarea rows={2} value={selectComment} onChange={(e) => setSelectComment(e.target.value)} placeholder="Notes for group and faculty guide..." />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectGroup(null)}>Cancel</Button>
            <Button disabled={busy || !selectedPropId} onClick={() => void handleSelectProposal()}>
              <CheckCircle2 className="mr-1.5 size-3.5" /> Confirm Selection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign / Reassign Guide Dialog */}
      <Dialog open={Boolean(guideGroup)} onOpenChange={(o) => !o && setGuideGroup(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Faculty Guide — {guideGroup?.name}</DialogTitle>
            <DialogDescription className="text-xs">
              {guideGroup?.guide_preferences?.length
                ? `Student preferences: ${guideGroup.guide_preferences.map((gp) => `#${gp.preference_order} ${gp.faculty_name}`).join(", ")}`
                : "Select an active faculty guide."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field>
              <FieldLabel className="text-xs">Faculty Guide</FieldLabel>
              <Autocomplete
                placeholder="Select faculty guide..."
                searchPlaceholder="Search faculty..."
                value={guideFacultyId}
                onValueChange={setGuideFacultyId}
                options={facultyGuides.map((f) => ({
                  value: f.id,
                  label: `${f.full_name} (${f.department_name ?? "Dept"} · ${f.assigned_groups_count} groups)`,
                }))}
              />
            </Field>
            <Field>
              <FieldLabel className="text-xs">Assignment / Reassignment Reason</FieldLabel>
              <Textarea
                rows={2}
                value={guideReason}
                onChange={(e) => setGuideReason(e.target.value)}
                placeholder="Mandatory when reassigning an existing guide..."
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGuideGroup(null)}>Cancel</Button>
            <Button disabled={busy || !guideFacultyId} onClick={() => void handleAssignGuide()}>Save Guide Assignment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modify / Reopen Deadline Dialog */}
      <Dialog open={Boolean(deadlineGroup)} onOpenChange={(o) => !o && setDeadlineGroup(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Editing Window — {deadlineGroup?.name}</DialogTitle>
            <DialogDescription className="text-xs">Extend or reopen the student editing window with a mandatory audit reason.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field>
              <FieldLabel className="text-xs">New Edit Deadline</FieldLabel>
              <Input type="datetime-local" value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} />
            </Field>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <span className="text-xs font-medium">Reopen Editing Window</span>
              <Switch checked={reopenEdit} onCheckedChange={setReopenEdit} />
            </div>
            <Field>
              <FieldLabel className="text-xs">Reason (mandatory)</FieldLabel>
              <Textarea rows={2} value={deadlineReason} onChange={(e) => setDeadlineReason(e.target.value)} placeholder="Why is the deadline being modified?" required />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeadlineGroup(null)}>Cancel</Button>
            <Button disabled={busy || !deadlineReason.trim()} onClick={() => void handleUpdateDeadline()}>Update Deadline</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
