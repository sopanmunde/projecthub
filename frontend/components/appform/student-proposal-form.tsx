"use client";

import * as React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Globe,
  Lock,
  Plus,
  Search,
  Send,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { EditCountdownBadge } from "@/components/dashboard/shared/edit-countdown-badge";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import {
  apiFetch,
  listAcademicYears,
  registrationApi,
  uploadProposalPdf,
  type AcademicYearDto,
  type DepartmentDto,
  type EligibleStudentDto,
  type FacultyGuideDto,
  type GroupDto,
  type ProjectDto,
  type ProposalSettingsDto,
} from "@/lib/backend-client";

const CLASS_SEMESTER_MAP: Record<string, string[]> = {
  "First Year": ["1", "2"],
  "Second Year": ["3", "4"],
  "Third Year": ["5", "6"],
  "Final Year": ["7", "8"],
};

export function StudentProposalForm({ onSubmitted }: { onSubmitted?: () => void }) {
  const { update } = useSession();
  const [group, setGroup] = useState<GroupDto | null>(null);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearDto[]>([]);
  const [facultyGuides, setFacultyGuides] = useState<FacultyGuideDto[]>([]);
  const [settings, setSettings] = useState<ProposalSettingsDto>({
    min_proposals: 3,
    max_proposals: 3,
    max_pdf_size_kb: 200,
    edit_window_hours: 48,
    college_name: "Prakalp Institute of Technology",
    email_enabled: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 1. Academic & 2. Group
  const [departmentId, setDepartmentId] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");
  const [className, setClassName] = useState("Final Year");
  const [semester, setSemester] = useState("8");
  const [section, setSection] = useState("A");
  const [groupName, setGroupName] = useState("");
  const [groupNumber, setGroupNumber] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [maxMembers, setMaxMembers] = useState("4");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);

  // 3. Members dialog
  const [memberDialogOpen, setMemberDialogOpen] = useState(false);
  const [eligibleStudents, setEligibleStudents] = useState<EligibleStudentDto[]>([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberDeptFilter, setMemberDeptFilter] = useState("all");
  const [memberClassFilter, setMemberClassFilter] = useState("all");

  // 4. Proposals
  const [prefOrder, setPrefOrder] = useState("1");
  const [propTitle, setPropTitle] = useState("");
  const [propDomain, setPropDomain] = useState("Software Systems");
  const [propAbstract, setPropAbstract] = useState("");
  const [propVisibility, setPropVisibility] = useState<"PRIVATE" | "PUBLIC">("PRIVATE");
  const [dupWarning, setDupWarning] = useState<ProjectDto[]>([]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  // 5. Guide preferences
  const [guidePref1, setGuidePref1] = useState("");
  const [guidePref2, setGuidePref2] = useState("");
  const [guidePref3, setGuidePref3] = useState("");

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [grps, depts, ays, guides] = await Promise.all([
        apiFetch<GroupDto[]>("/groups"),
        fetch("/api/departments").then((r) => (r.ok ? r.json() : [])) as Promise<DepartmentDto[]>,
        listAcademicYears().catch(() => [] as AcademicYearDto[]),
        registrationApi.listFacultyGuides().catch(() => [] as FacultyGuideDto[]),
      ]);
      const cfg = await registrationApi.getSettings().catch(() => null);
      if (cfg) setSettings({ ...settings, ...cfg });
      setDepartments(depts);
      setAcademicYears(ays);
      setFacultyGuides(guides);

      const g = grps[0] ?? null;
      setGroup(g);
      if (g) {
        if (g.department_id) setDepartmentId(g.department_id);
        if (g.academic_year_id) setAcademicYearId(g.academic_year_id);
        if (g.class_name) setClassName(g.class_name);
        if (g.semester) setSemester(g.semester);
        if (g.section) setSection(g.section);
        setGroupName(g.name);
        setGroupNumber(g.group_number ?? "");
        setGroupDescription(g.description ?? "");
        setMaxMembers(String(g.max_members));
        if (g.guide_preferences?.length === 3) {
          setGuidePref1(g.guide_preferences[0].faculty_id);
          setGuidePref2(g.guide_preferences[1].faculty_id);
          setGuidePref3(g.guide_preferences[2].faculty_id);
        }
        const nextIdx = Math.min(cfg?.max_proposals ?? 3, g.projects.length + 1);
        setPrefOrder(String(nextIdx));
      } else {
        if (depts[0] && !departmentId) setDepartmentId(depts[0].id);
        const activeAy = ays.find((a) => a.is_active) ?? ays[0];
        if (activeAy && !academicYearId) setAcademicYearId(activeAy.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load registration form.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, departmentId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadEligible = useCallback(async () => {
    try {
      const rows = await registrationApi.listEligibleStudents({
        q: memberSearch.trim() || undefined,
        department_id: memberDeptFilter !== "all" ? memberDeptFilter : undefined,
        class_name: memberClassFilter !== "all" ? memberClassFilter : undefined,
      });
      setEligibleStudents(rows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load eligible students.");
    }
  }, [memberSearch, memberDeptFilter, memberClassFilter]);

  useEffect(() => {
    if (memberDialogOpen) void loadEligible();
  }, [memberDialogOpen, loadEligible]);

  const allowedSemesters = useMemo(() => CLASS_SEMESTER_MAP[className] ?? ["1", "2", "3", "4", "5", "6", "7", "8"], [className]);

  useEffect(() => {
    if (!allowedSemesters.includes(semester)) {
      setSemester(allowedSemesters[0]);
    }
  }, [allowedSemesters, semester]);

  async function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim()) return;
    setBusy(true);
    try {
      if (!group) {
        const created = await apiFetch<GroupDto>("/groups", {
          method: "POST",
          body: JSON.stringify({
            name: groupName.trim(),
            group_number: groupNumber.trim() || null,
            description: groupDescription.trim() || null,
            department_id: departmentId || null,
            academic_year_id: academicYearId || null,
            class_name: className,
            semester,
            section,
            max_members: Number(maxMembers),
          }),
        });
        await update({ groupId: created.id, groupName: created.name });
        toast.success(`Group "${created.name}" created (${created.registration_id ?? created.join_code}).`);
      } else {
        await apiFetch(`/groups/${group.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: groupName.trim(),
            group_number: groupNumber.trim() || null,
            description: groupDescription.trim() || null,
            academic_year_id: academicYearId || null,
            class_name: className,
            semester,
            section,
            max_members: Number(maxMembers),
          }),
        });
        toast.success("Academic and group details saved.");
      }
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save group.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    try {
      const joined = await apiFetch<GroupDto>("/groups/join", {
        method: "POST",
        body: JSON.stringify({ join_code: joinCode.trim().toUpperCase() }),
      });
      await update({ groupId: joined.id, groupName: joined.name });
      toast.success(`Joined group "${joined.name}".`);
      setJoinCode("");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to join group.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMember(student: EligibleStudentDto) {
    if (!group) return;
    setBusy(true);
    try {
      await apiFetch(`/groups/${group.id}/members`, {
        method: "POST",
        body: JSON.stringify({
          user_id: student.user_id,
          email: student.email,
          roll_no: student.roll_number,
          first_name: student.full_name.split(" ")[0] ?? "",
          last_name: student.full_name.split(" ").slice(1).join(" "),
        }),
      });
      toast.success(`Added ${student.full_name} to group.`);
      await loadAll();
      await loadEligible();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add member.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(memberId: string) {
    if (!group) return;
    setBusy(true);
    try {
      await apiFetch(`/groups/${group.id}/members/${memberId}`, { method: "DELETE" });
      toast.success("Member removed.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove member.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckDuplicate(title: string) {
    if (title.trim().length < 4) return;
    try {
      const matches = await apiFetch<ProjectDto[]>(`/projects/duplicates?title=${encodeURIComponent(title.trim())}`);
      setDupWarning(matches.filter((m) => m.group_id !== group?.id));
    } catch {}
  }

  async function handleCreateProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!group) {
      toast.error("Save your group details first (Section 2).");
      return;
    }
    setBusy(true);
    try {
      await apiFetch<ProjectDto>("/projects", {
        method: "POST",
        body: JSON.stringify({
          group_id: group.id,
          title: propTitle.trim(),
          abstract: propAbstract.trim(),
          domain: propDomain.trim() || "Software Systems",
          preference_order: Number(prefOrder),
          visibility: propVisibility,
        }),
      });
      toast.success(`Proposal #${prefOrder} saved. Upload its PDF below.`);
      setPropTitle("");
      setPropAbstract("");
      setDupWarning([]);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save proposal.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadPdf(projectId: string, file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Only PDF files (.pdf) are allowed.");
      return;
    }
    if (file.size > settings.max_pdf_size_kb * 1024) {
      toast.error(`PDF exceeds maximum allowed size of ${settings.max_pdf_size_kb} KB.`);
      return;
    }
    setUploadingId(projectId);
    try {
      await uploadProposalPdf(projectId, file);
      toast.success(`Uploaded ${file.name}.`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF upload failed.");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleToggleVisibility(project: ProjectDto) {
    const next = project.visibility === "PUBLIC" ? "PRIVATE" : "PUBLIC";
    try {
      await apiFetch(`/projects/${project.id}`, {
        method: "PATCH",
        body: JSON.stringify({ visibility: next }),
      });
      toast.success(`Visibility set to ${next}.`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update visibility.");
    }
  }

  async function handleSaveGuidePreferences(e: React.FormEvent) {
    e.preventDefault();
    if (!group) return;
    if (!guidePref1 || !guidePref2 || !guidePref3) {
      toast.error("Select all 3 faculty guide preferences.");
      return;
    }
    if (new Set([guidePref1, guidePref2, guidePref3]).size !== 3) {
      toast.error("All 3 guide preferences must be distinct.");
      return;
    }
    setBusy(true);
    try {
      await registrationApi.saveGuidePreferences(group.id, [guidePref1, guidePref2, guidePref3]);
      toast.success("Faculty guide preferences saved.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save guide preferences.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFinalSubmit() {
    if (!group) return;
    setBusy(true);
    try {
      const submitted = await registrationApi.submitGroup(group.id);
      setGroup(submitted);
      toast.success("Project group registration submitted!");
      await loadAll();
      onSubmitted?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission validation failed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading proposal registration form..." />;
  if (error) return <ErrorState title="Registration Error" description={error} onRetry={() => void loadAll()} />;

  const proposalsCount = group?.projects.length ?? 0;
  const allPdfsUploaded = Boolean(group && group.projects.length >= settings.min_proposals && group.projects.every((p) => Boolean(p.pdf_file_name)));
  const guidesSelected = Boolean(group && group.guide_preferences && group.guide_preferences.length === 3);
  const membersValid = Boolean(group && group.members.length >= 1 && group.members.length <= 4);
  const readyToSubmit = Boolean(group && group.status === "DRAFT" && membersValid && allPdfsUploaded && guidesSelected);

  const readyCount = [Boolean(group), membersValid, allPdfsUploaded, guidesSelected].filter(Boolean).length;
  const progressPct = Math.round((readyCount / 4) * 100);

  return (
    <Card className="w-full shadow-xs">
      <CardContent className="space-y-8 p-6 sm:p-8">
      {/* Top Form Header + Completion Bar */}
      <div className="space-y-3 border-b pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Student Project Proposal Registration</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Complete all 6 sections below and submit before the cycle deadline.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {group && <EditCountdownBadge editDeadline={group.edit_deadline} status={group.status} />}
            {group && (
              <Badge variant="outline" className="font-mono text-xs">
                {group.registration_id ?? group.join_code}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
          <span className="text-xs font-medium tabular-nums text-muted-foreground">{readyCount}/4 sections ready</span>
        </div>
      </div>

      {/* 1. Academic Selection & 2. Group Details */}
      <form onSubmit={handleSaveGroup} className="space-y-8">
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold">1</span>
            <div>
              <h2 className="text-base font-semibold leading-tight">Academic Selection</h2>
              <p className="text-xs text-muted-foreground">Select your department, academic session, class, semester, and section.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field>
              <FieldLabel className="text-xs">Department</FieldLabel>
              <Select value={departmentId} onValueChange={setDepartmentId} disabled={Boolean(group)}>
                <SelectTrigger><SelectValue placeholder="Select Department" /></SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name} ({d.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Academic Year</FieldLabel>
              <Select value={academicYearId} onValueChange={setAcademicYearId}>
                <SelectTrigger><SelectValue placeholder="Select Academic Year" /></SelectTrigger>
                <SelectContent>
                  {academicYears.map((ay) => (
                    <SelectItem key={ay.id} value={ay.id}>{ay.name}{ay.is_active ? " (Active)" : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Class</FieldLabel>
              <Select value={className} onValueChange={setClassName}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.keys(CLASS_SEMESTER_MAP).map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Semester</FieldLabel>
              <Select value={semester} onValueChange={setSemester}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {allowedSemesters.map((s) => (
                    <SelectItem key={s} value={s}>Semester {s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Section</FieldLabel>
              <Select value={section} onValueChange={setSection}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["A", "B", "C"].map((sec) => (
                    <SelectItem key={sec} value={sec}>Section {sec}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </section>

        <Separator />

        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold">2</span>
            <div>
              <h2 className="text-base font-semibold leading-tight">Group Details</h2>
              <p className="text-xs text-muted-foreground">Create your project group (you are included as leader) or join an existing group.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field>
              <FieldLabel className="text-xs">Group Name</FieldLabel>
              <Input value={groupName} onChange={(e) => setGroupName(e.target.value)} required placeholder="e.g. Alpha Neural Builders" />
            </Field>
            <Field>
              <FieldLabel className="text-xs">Group Number</FieldLabel>
              <Input value={groupNumber} onChange={(e) => setGroupNumber(e.target.value)} placeholder="e.g. G-04" />
            </Field>
            <Field>
              <FieldLabel className="text-xs">Maximum Members (1–4)</FieldLabel>
              <Select value={maxMembers} onValueChange={setMaxMembers}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["1", "2", "3", "4"].map((n) => (
                    <SelectItem key={n} value={n}>{n} Member{n === "1" ? "" : "s"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field>
            <FieldLabel className="text-xs">Optional Description</FieldLabel>
            <Textarea rows={2} value={groupDescription} onChange={(e) => setGroupDescription(e.target.value)} placeholder="Brief summary of your team's focus area..." />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>
              {busy && <Spinner className="mr-1.5 size-3.5" />}
              {group ? "Save Academic & Group Details" : "Create Group"}
            </Button>
          </div>
        </section>
      </form>

      {!group && (
        <form onSubmit={handleJoinGroup} className="flex items-end gap-2">
          <Field className="flex-1">
            <FieldLabel className="text-xs">Or Join Existing Group via Join Code</FieldLabel>
            <Input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} placeholder="GRP-XXXXXX" required />
          </Field>
          <Button type="submit" variant="outline" disabled={busy}>Join Group</Button>
        </form>
      )}

      <Separator />

      {/* 3. Group Members */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold">3</span>
            <div>
              <h2 className="text-base font-semibold leading-tight">Group Members ({group?.members.length ?? 0}/{group?.max_members ?? 4})</h2>
              <p className="text-xs text-muted-foreground">Select 1–4 eligible students. Cross-department members are supported.</p>
            </div>
          </div>
          <Dialog open={memberDialogOpen} onOpenChange={setMemberDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={!group || group.members.length >= group.max_members}>
                <UserPlus className="mr-1.5 size-3.5" />
                Add Member
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>Select Eligible Students</DialogTitle>
                <DialogDescription className="text-xs">Cross-department students not reserved in another group are listed below.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                  <Input value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} placeholder="Search name, email, roll..." className="pl-8 text-xs" />
                </div>
                <Select value={memberDeptFilter} onValueChange={setMemberDeptFilter}>
                  <SelectTrigger className="text-xs"><SelectValue placeholder="Department" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Departments</SelectItem>
                    {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.code}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={memberClassFilter} onValueChange={setMemberClassFilter}>
                  <SelectTrigger className="text-xs"><SelectValue placeholder="Class" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {Object.keys(CLASS_SEMESTER_MAP).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Roll No</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {eligibleStudents.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground">No eligible students found.</TableCell></TableRow>
                    ) : eligibleStudents.map((s) => (
                      <TableRow key={s.user_id}>
                        <TableCell>
                          <div className="text-xs font-medium">{s.full_name}</div>
                          <div className="text-[11px] text-muted-foreground">{s.email}</div>
                        </TableCell>
                        <TableCell className="text-xs font-mono">{s.roll_number || "—"}</TableCell>
                        <TableCell className="text-xs">{s.department_name ?? "—"}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => void handleAddMember(s)}>
                            <Plus className="mr-1 size-3" /> Add
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {group && (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Roll Number</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.members.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs font-medium">{m.first_name} {m.last_name}</TableCell>
                    <TableCell className="text-xs font-mono">{m.roll_no || "—"}</TableCell>
                    <TableCell className="text-xs">{m.department_name ?? "—"}</TableCell>
                    <TableCell><Badge variant={m.is_leader ? "default" : "secondary"} className="text-[11px]">{m.is_leader ? "Leader" : "Member"}</Badge></TableCell>
                    <TableCell className="text-right">
                      {!m.is_leader && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" disabled={busy} onClick={() => void handleRemoveMember(m.id)}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <Separator />

      {/* 4. Project Proposals */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold">4</span>
          <div>
            <h2 className="text-base font-semibold leading-tight">Project Proposals ({proposalsCount}/{settings.max_proposals})</h2>
            <p className="text-xs text-muted-foreground">
              Submit {settings.min_proposals}–{settings.max_proposals} proposals in preference order, each with a PDF (max {settings.max_pdf_size_kb} KB) and visibility.
            </p>
          </div>
        </div>

        {proposalsCount < settings.max_proposals && (
          <form onSubmit={handleCreateProposal} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel className="text-xs">Preference Order</FieldLabel>
                <Select value={prefOrder} onValueChange={setPrefOrder}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1st Preference</SelectItem>
                    <SelectItem value="2">2nd Preference</SelectItem>
                    <SelectItem value="3">3rd Preference</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel className="text-xs">Project Title</FieldLabel>
                <Input
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  onBlur={() => void handleCheckDuplicate(propTitle)}
                  minLength={5}
                  required
                  placeholder="Enter project title..."
                />
              </Field>
            </div>
            {dupWarning.length > 0 && (
              <Alert className="border-amber-500/40 bg-amber-500/5">
                <AlertTriangle className="size-4 text-amber-600" />
                <AlertTitle className="text-xs">Similar Title Detected</AlertTitle>
                <AlertDescription className="text-xs">
                  Matches: {dupWarning.map((d) => `"${d.title}"`).join(", ")}.
                </AlertDescription>
              </Alert>
            )}
            <Field>
              <FieldLabel className="text-xs">Visibility</FieldLabel>
              <RadioGroup
                value={propVisibility}
                onValueChange={(v) => setPropVisibility(v as "PRIVATE" | "PUBLIC")}
                className="grid gap-3 pt-1 sm:grid-cols-2"
              >
                <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${propVisibility === "PRIVATE" ? "border-primary bg-primary/5" : "hover:bg-muted/40"}`}>
                  <RadioGroupItem value="PRIVATE" className="mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Lock className="size-3.5 text-amber-600" /> Private
                    </div>
                    <p className="text-[11px] text-muted-foreground">Visible only to group members, guide, coordinator, and HOD.</p>
                  </div>
                </label>
                <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${propVisibility === "PUBLIC" ? "border-primary bg-primary/5" : "hover:bg-muted/40"}`}>
                  <RadioGroupItem value="PUBLIC" className="mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Globe className="size-3.5 text-emerald-600" /> Public
                    </div>
                    <p className="text-[11px] text-muted-foreground">Read-only visibility for authenticated institutional users.</p>
                  </div>
                </label>
              </RadioGroup>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Domain</FieldLabel>
              <Input value={propDomain} onChange={(e) => setPropDomain(e.target.value)} placeholder="AI / IoT / Systems" />
            </Field>
            <Field>
              <FieldLabel className="text-xs">Abstract (min 20 characters)</FieldLabel>
              <Textarea rows={3} value={propAbstract} onChange={(e) => setPropAbstract(e.target.value)} minLength={20} required placeholder="Problem statement, methodology, expected outcomes..." />
            </Field>
            <Button type="submit" variant="outline" disabled={busy || !group}>
              {busy ? <Spinner className="mr-1.5 size-3.5" /> : <Plus className="mr-1.5 size-3.5" />}
              Add Proposal #{prefOrder}
            </Button>
          </form>
        )}

        {group && group.projects.length > 0 && (
          <div className="divide-y rounded-lg border">
            {group.projects.map((p) => (
              <div key={p.id} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[11px]">Pref #{p.preference_order ?? 1}</Badge>
                    <span className="text-sm font-semibold">{p.title}</span>
                    <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => void handleToggleVisibility(p)}>
                      {p.visibility === "PUBLIC" ? <Globe className="mr-1 size-3 text-emerald-600" /> : <Lock className="mr-1 size-3 text-amber-600" />}
                      {p.visibility ?? "PRIVATE"}
                    </Button>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{p.abstract}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.pdf_file_name ? `PDF: ${p.pdf_file_name} (${((p.pdf_file_size ?? 0) / 1024).toFixed(1)} KB)` : "Missing required PDF"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PdfPreviewDialog projectId={p.id} projectTitle={p.title} fileName={p.pdf_file_name} fileSize={p.pdf_file_size} />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                    <FileUp className="size-3.5" />
                    {uploadingId === p.id ? "Uploading..." : p.pdf_file_name ? "Replace PDF" : "Upload PDF"}
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      disabled={uploadingId === p.id}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadPdf(p.id, f);
                      }}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Separator />

      {/* 5. Faculty Guide Preferences */}
      <form onSubmit={handleSaveGuidePreferences} className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold">5</span>
          <div>
            <h2 className="text-base font-semibold leading-tight">Faculty Guide Preferences</h2>
            <p className="text-xs text-muted-foreground">Select 3 distinct active Faculty Guides in preference order.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "1st Preference", value: guidePref1, set: setGuidePref1 },
            { label: "2nd Preference", value: guidePref2, set: setGuidePref2 },
            { label: "3rd Preference", value: guidePref3, set: setGuidePref3 },
          ].map((slot) => (
            <Field key={slot.label}>
              <FieldLabel className="text-xs">{slot.label}</FieldLabel>
              <Autocomplete
                placeholder="Select guide..."
                searchPlaceholder="Search faculty..."
                value={slot.value}
                onValueChange={slot.set}
                options={facultyGuides.map((f) => ({
                  value: f.id,
                  label: `${f.full_name} (${f.department_name ?? "Dept"})`,
                }))}
              />
            </Field>
          ))}
        </div>
        <Button type="submit" variant="outline" disabled={busy || !group}>
          {busy && <Spinner className="mr-1.5 size-3.5" />}
          Save Guide Preferences
        </Button>
      </form>

      <Separator />

      {/* 6. Final Submission */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold">6</span>
          <div>
            <h2 className="text-base font-semibold leading-tight">Final Submission</h2>
            <p className="text-xs text-muted-foreground">
              Verify all items below before submitting (editable for {settings.edit_window_hours}h after submission).
            </p>
          </div>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {[
            { ok: Boolean(group), label: "Academic & Group Details" },
            { ok: membersValid, label: `Members (${group?.members.length ?? 0}/4)` },
            { ok: allPdfsUploaded, label: `Proposals & PDFs (${proposalsCount}/${settings.min_proposals})` },
            { ok: guidesSelected, label: `3 Distinct Guide Preferences (${group?.guide_preferences?.length ?? 0}/3)` },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between rounded-md border px-3 py-2 text-xs">
              <span className="font-medium">{item.label}</span>
              <Badge variant={item.ok ? "default" : "secondary"} className="text-[10px]">
                {item.ok ? "Ready" : "Incomplete"}
              </Badge>
            </div>
          ))}
        </div>

        {group?.status !== "DRAFT" ? (
          <Alert className="border-emerald-500/30 bg-emerald-500/5">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <AlertTitle className="text-xs">Registration Submitted</AlertTitle>
            <AlertDescription className="text-xs">
              Submitted on {group?.submitted_at ? new Date(group.submitted_at).toLocaleString() : "—"}.
            </AlertDescription>
          </Alert>
        ) : (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={!readyToSubmit || busy}>
                <Send className="mr-1.5 size-4" />
                Submit Group Registration
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirm Final Registration Submission</AlertDialogTitle>
                <AlertDialogDescription>
                  Submitting &ldquo;{group?.name}&rdquo; will send your {proposalsCount} proposals and 3 guide preferences to the Coordinator. You will have {settings.edit_window_hours} hours to make permitted edits.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => void handleFinalSubmit()}>Confirm Submit</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </section>
      </CardContent>
    </Card>
  );
}
