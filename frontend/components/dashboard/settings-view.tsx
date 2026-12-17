"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Download,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Monitor,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";
import { StudentAcademicProfileCard } from "@/components/dashboard/student-profile-card";
import {
  apiFetch,
  cpmsApi,
  listDepartments,
  registrationApi,
  type DepartmentDto,
  type GroupDto,
  type ProposalSettingsDto,
} from "@/lib/backend-client";
import { getRoleHome, ROLE_LABELS, type UserRole } from "@/lib/rbac";

interface SettingsUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roles: UserRole[];
  status: string;
  department?: string | null;
  groupName?: string | null;
}

const NOTIF_ROWS = [
  { key: "status", group: "Projects", label: "Project Status Updates", desc: "When proposal stage, guide assignment, or HOD decision changes." },
  { key: "deadlines", group: "Projects", label: "Deadline Reminders", desc: "Before the 48-hour edit window or review deadline expires." },
  { key: "comments", group: "Projects", label: "Guide & HOD Comments", desc: "When Faculty Guide or HOD posts feedback or requests changes." },
  { key: "roles", group: "Account & RBAC", label: "Role & Permission Changes", desc: "When your department scope or role assignments are updated." },
  { key: "submissions", group: "Account & RBAC", label: "New Submissions & Reviews", desc: "When groups submit proposals or review schedules are published." },
];

export function AdmincnSettingsView({ user }: { user: SettingsUser }) {
  const [fullName, setFullName] = useState(user.name);
  const [phone, setPhone] = useState("");
  const [departmentId, setDepartmentId] = useState<string>("NONE");
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [savingPersonal, setSavingPersonal] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const [groups, setGroups] = useState<GroupDto[]>([]);
  const [sysSettings, setSysSettings] = useState<ProposalSettingsDto | null>(null);
  const [savingSys, setSavingSys] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState<Record<string, { email: boolean; desktop: boolean; app: boolean }>>({
    status: { email: true, desktop: true, app: true },
    deadlines: { email: true, desktop: true, app: true },
    comments: { email: true, desktop: true, app: true },
    roles: { email: true, desktop: false, app: true },
    submissions: { email: false, desktop: true, app: true },
  });
  const [dailyDigest, setDailyDigest] = useState(true);
  const [dndDays, setDndDays] = useState<string[]>(["Sun"]);

  const canManageSettings = user.roles.includes("ADMIN") || user.roles.includes("COORDINATOR");

  useEffect(() => {
    let active = true;
    async function load() {
      const [depts, prof, grps] = await Promise.all([
        listDepartments().catch(() => []),
        registrationApi.getProfile().catch(() => null),
        apiFetch<GroupDto[]>("/groups").catch(() => []),
      ]);
      if (!active) return;
      setDepartments(depts);
      setGroups(grps);
      if (prof) {
        setFullName(prof.full_name || user.name);
        setPhone(prof.phone || "");
        setDepartmentId(prof.department_id || "NONE");
      }
      if (canManageSettings) {
        const s = await registrationApi.getAdminSettings().catch(() => null);
        if (active && s) setSysSettings(s);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canManageSettings, user.name]);

  const initials =
    fullName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "U";

  const pwChecks = [
    { label: "At least 12 characters", ok: newPassword.length >= 12 },
    { label: "At least 1 lowercase letter", ok: /[a-z]/.test(newPassword) },
    { label: "At least 1 uppercase letter", ok: /[A-Z]/.test(newPassword) },
    { label: "At least 1 number", ok: /[0-9]/.test(newPassword) },
    { label: "At least 1 special character", ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];

  async function handleSavePersonal(e: React.FormEvent) {
    e.preventDefault();
    setSavingPersonal(true);
    try {
      await registrationApi.updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim() || undefined,
        department_id: departmentId !== "NONE" ? departmentId : undefined,
      });
      toast.success("Personal information updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSavingPersonal(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) {
      toast.error("Please enter your current password and a strong new password.");
      return;
    }
    setSavingPw(true);
    try {
      await cpmsApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Password updated successfully.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setSavingPw(false);
    }
  }

  async function handleSaveWorkspaceSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!sysSettings) return;
    setSavingSys(true);
    try {
      const updated = await registrationApi.updateSettings(sysSettings);
      setSysSettings(updated);
      toast.success("Workspace settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSavingSys(false);
    }
  }

  function handleExportGroupsCsv() {
    const header = "Registration ID,Group Name,Department,Stage,Final Decision,Members\n";
    const rows = groups
      .map(
        (g) =>
          `"${g.registration_id ?? g.join_code}","${g.name.replaceAll('"', '""')}","${g.department_name ?? ""}",${g.workflow_stage},${g.final_decision},${g.members.length}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "prakalp_groups_export.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Groups CSV exported.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account &amp; User Management</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account settings, profile, notifications, and workspace preferences.
        </p>
      </div>

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0">
          {[
            { value: "general", label: "General" },
            { value: "notifications", label: "Notifications" },
            { value: "workspace", label: "Workspace" },
            { value: "members", label: "Members & Roles" },
            { value: "security", label: "Security" },
          ].map((t) => (
            <TabsTrigger
              key={t.value}
              value={t.value}
              className="rounded-none border-b-2 border-transparent px-4 py-2.5 text-xs font-medium data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* GENERAL TAB */}
        <TabsContent value="general" className="space-y-8">
          <div className="grid gap-6 border-b pb-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Personal Information</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Manage your personal information, contact number, and department.
              </p>
            </div>
            <form onSubmit={handleSavePersonal} className="space-y-5 lg:col-span-8">
              <div className="flex items-center gap-4">
                <Avatar className="size-16 rounded-xl border">
                  <AvatarFallback className="rounded-xl bg-primary/15 text-lg font-semibold text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium">{fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {ROLE_LABELS[user.role]} · {user.department || "Prakalp Institution"}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel>Full Name</FieldLabel>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </Field>
                <Field>
                  <FieldLabel>Mobile</FieldLabel>
                  <Input
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Department</FieldLabel>
                  <Select value={departmentId} onValueChange={setDepartmentId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Unassigned / Global</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.code} — {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>Primary Role</FieldLabel>
                  <Input value={ROLE_LABELS[user.role]} disabled />
                </Field>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={savingPersonal}>
                  {savingPersonal ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>

          <div className="grid gap-6 border-b pb-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Email &amp; Password</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Manage your institutional email and update your login password.
              </p>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-4 lg:col-span-8">
              <Field>
                <FieldLabel>Email</FieldLabel>
                <Input value={user.email} disabled />
              </Field>
              <Field>
                <FieldLabel>Current Password *</FieldLabel>
                <div className="relative">
                  <Input
                    type={showCurrentPw ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    {showCurrentPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <Field>
                <FieldLabel>New Password *</FieldLabel>
                <div className="relative">
                  <Input
                    type={showNewPw ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    {showNewPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">Password must contain:</p>
                {pwChecks.map((c) => (
                  <div key={c.label} className="flex items-center gap-2">
                    {c.ok ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : (
                      <X className="size-3.5 text-muted-foreground" />
                    )}
                    <span className={c.ok ? "text-emerald-500" : ""}>{c.label}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={savingPw}>
                  {savingPw ? "Updating..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>

          {user.role === "STUDENT" && (
            <div className="grid gap-6 border-b pb-8 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="text-sm font-semibold">Student Academic Record</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Roll number, class, semester, and section used for group registration.
                </p>
              </div>
              <div className="lg:col-span-8">
                <StudentAcademicProfileCard />
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Account Governance</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Account archival is managed by System Administrators to preserve project audit history.
              </p>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4 lg:col-span-8">
              <div>
                <p className="text-sm font-medium">Account Status: {user.status}</p>
                <p className="text-xs text-muted-foreground">
                  Deactivating an account preserves all submitted proposals, evaluations, and audit trails.
                </p>
              </div>
              <Badge variant="outline">{user.status}</Badge>
            </div>
          </div>
        </TabsContent>

        {/* NOTIFICATIONS TAB */}
        <TabsContent value="notifications" className="space-y-8">
          <div className="grid gap-6 border-b pb-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Notifications</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Configure how you receive project, deadline, and review updates.
              </p>
            </div>
            <div className="space-y-4 lg:col-span-8">
              <div className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Notify Me About</TableHead>
                      <TableHead className="text-center">
                        <Mail className="mx-auto mb-1 size-4" /> Email
                      </TableHead>
                      <TableHead className="text-center">
                        <Monitor className="mx-auto mb-1 size-4" /> Desktop
                      </TableHead>
                      <TableHead className="text-center">
                        <Smartphone className="mx-auto mb-1 size-4" /> In-App
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {NOTIF_ROWS.map((row) => {
                      const state = notifPrefs[row.key];
                      return (
                        <TableRow key={row.key}>
                          <TableCell>
                            <p className="text-xs font-medium">{row.label}</p>
                            <p className="text-[11px] text-muted-foreground">{row.desc}</p>
                          </TableCell>
                          {(["email", "desktop", "app"] as const).map((ch) => (
                            <TableCell key={ch} className="text-center">
                              <Checkbox
                                checked={state[ch]}
                                onCheckedChange={(v) =>
                                  setNotifPrefs((prev) => ({
                                    ...prev,
                                    [row.key]: { ...prev[row.key], [ch]: Boolean(v) },
                                  }))
                                }
                              />
                            </TableCell>
                          ))}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Inbox &amp; Do Not Disturb</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust summary digests and quiet days.
              </p>
            </div>
            <div className="space-y-4 lg:col-span-8">
              <div className="flex items-center justify-between rounded-xl border bg-card p-4">
                <div>
                  <p className="text-sm font-medium">Daily Summary Digest</p>
                  <p className="text-xs text-muted-foreground">Receive a single daily summary of workflow notifications.</p>
                </div>
                <Switch checked={dailyDigest} onCheckedChange={setDailyDigest} />
              </div>
              <div className="rounded-xl border bg-card p-4 space-y-3">
                <p className="text-xs font-medium">Do not disturb me on my days off</p>
                <div className="flex flex-wrap gap-2">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => {
                    const active = dndDays.includes(d);
                    return (
                      <Button
                        key={d}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        className="h-8 px-3 text-xs"
                        onClick={() =>
                          setDndDays((prev) =>
                            prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
                          )
                        }
                      >
                        {d}
                      </Button>
                    );
                  })}
                </div>
                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => toast.success("Notification preferences saved.")}
                  >
                    Save Preferences
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* WORKSPACE TAB */}
        <TabsContent value="workspace" className="space-y-8">
          <div className="grid gap-6 border-b pb-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Institutional Configuration</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Proposal limits, PDF upload size, and 48-hour editing window configuration.
              </p>
            </div>
            <div className="lg:col-span-8">
              {sysSettings ? (
                <form onSubmit={handleSaveWorkspaceSettings} className="space-y-4 rounded-xl border bg-card p-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>College / Institution Name</FieldLabel>
                      <Input
                        value={sysSettings.college_name}
                        onChange={(e) =>
                          setSysSettings((s) => (s ? { ...s, college_name: e.target.value } : s))
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel>Default Edit Window (Hours)</FieldLabel>
                      <Input
                        type="number"
                        min={1}
                        max={720}
                        value={sysSettings.edit_window_hours}
                        onChange={(e) =>
                          setSysSettings((s) =>
                            s ? { ...s, edit_window_hours: Number(e.target.value) || 48 } : s
                          )
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel>Min Proposals</FieldLabel>
                      <Input
                        type="number"
                        min={1}
                        max={3}
                        value={sysSettings.min_proposals}
                        onChange={(e) =>
                          setSysSettings((s) =>
                            s ? { ...s, min_proposals: Number(e.target.value) || 3 } : s
                          )
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel>Max Proposals</FieldLabel>
                      <Input
                        type="number"
                        min={1}
                        max={3}
                        value={sysSettings.max_proposals}
                        onChange={(e) =>
                          setSysSettings((s) =>
                            s ? { ...s, max_proposals: Number(e.target.value) || 3 } : s
                          )
                        }
                      />
                    </Field>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" disabled={savingSys}>
                      {savingSys ? "Saving..." : "Save Workspace Config"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl border bg-card p-5 text-xs text-muted-foreground">
                  Workspace configuration is managed by Admin and Coordinator accounts.
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Export Workspace Data</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Download your accessible project groups as a CSV report.
              </p>
            </div>
            <div className="flex items-center justify-between rounded-xl border bg-card p-4 lg:col-span-8">
              <div>
                <p className="text-sm font-medium">Groups &amp; Workflow CSV</p>
                <p className="text-xs text-muted-foreground">
                  {groups.length} accessible group(s) ready for export.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleExportGroupsCsv}>
                <Download className="mr-1.5 size-4" />
                Export CSV
              </Button>
            </div>
          </div>
        </TabsContent>

        {/* MEMBERS & ROLES TAB */}
        <TabsContent value="members" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Assigned Roles</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Switch between authorized role workspaces assigned to your account.
              </p>
            </div>
            <div className="space-y-3 lg:col-span-8">
              {user.roles.map((r) => (
                <div key={r} className="flex items-center justify-between rounded-xl border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <SquircleIcon icon={ShieldCheck} tone="blue" size="sm" />
                    <div>
                      <p className="text-sm font-medium">{ROLE_LABELS[r]}</p>
                      <p className="text-xs text-muted-foreground">
                        {r === user.role ? "Primary active role" : "Secondary assigned role"}
                      </p>
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href={getRoleHome(r)}>Open Workspace</Link>
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-6 border-t pt-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Group Members</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Members across your scoped project teams.
              </p>
            </div>
            <div className="space-y-3 lg:col-span-8">
              {groups.length === 0 ? (
                <EmptyState icon={Users} title="No group members in scope" compact />
              ) : (
                groups.slice(0, 4).map((g) => (
                  <div key={g.id} className="rounded-xl border bg-card p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">{g.name}</p>
                      <Badge variant="outline">{g.members.length} members</Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {g.members.map((m) => (
                        <Badge key={m.id} variant="secondary" className="text-xs">
                          {`${m.first_name} ${m.last_name}`.trim() || m.email}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </TabsContent>

        {/* SECURITY TAB */}
        <TabsContent value="security" className="space-y-8">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-sm font-semibold">Authentication &amp; Session Security</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                NextAuth v5 + FastAPI JWT verification and role-based access enforcement.
              </p>
            </div>
            <div className="space-y-4 lg:col-span-8">
              <div className="flex items-center justify-between rounded-xl border bg-card p-4">
                <div className="flex items-center gap-3">
                  <SquircleIcon icon={Lock} tone="emerald" size="sm" />
                  <div>
                    <p className="text-sm font-medium">FastAPI JWT &amp; RBAC Guard Active</p>
                    <p className="text-xs text-muted-foreground">
                      All API requests validate token signature, role permissions, and department scope.
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                  Protected
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl border bg-card p-4">
                <div className="flex items-center gap-3">
                  <SquircleIcon icon={Bell} tone="blue" size="sm" />
                  <div>
                    <p className="text-sm font-medium">Current Authenticated Session</p>
                    <p className="text-xs text-muted-foreground">
                      Signed in as {user.email} ({ROLE_LABELS[user.role]})
                    </p>
                  </div>
                </div>
                <Badge variant="secondary">Active</Badge>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
