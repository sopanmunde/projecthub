"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, ShieldAlert, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  apiFetch,
  bulkImportUsers,
  createAcademicYear,
  createBatch,
  createDepartment,
  listAcademicYears,
  listBatches,
  listDepartments,
  type AcademicYearDto,
  type AuditLogDto,
  type BatchDto,
  type DepartmentDto,
  type UserDto,
} from "@/lib/backend-client";
import { ROLE_LABELS, type AccountStatus, type UserRole } from "@/lib/rbac";

interface AdminUsersPanelProps {
  users: UserDto[];
  auditLogs: AuditLogDto[];
  canMutate: boolean;
  onRefresh: () => void | Promise<void>;
}

export function AdminUsersPanel({
  users,
  auditLogs,
  canMutate,
  onRefresh,
}: AdminUsersPanelProps) {
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("FACULTY");
  const [newDepartmentId, setNewDepartmentId] = useState("");
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [years, setYears] = useState<AcademicYearDto[]>([]);
  const [batches, setBatches] = useState<BatchDto[]>([]);
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [yearName, setYearName] = useState("");
  const [batchName, setBatchName] = useState("");
  const [batchDeptId, setBatchDeptId] = useState("");
  const [batchYearId, setBatchYearId] = useState("");
  const [importing, setImporting] = useState(false);

  const pendingUsers = useMemo(
    () => users.filter((u) => u.status === "PENDING"),
    [users]
  );

  useEffect(() => { void refreshMasterData(); }, []);

  async function refreshMasterData() {
    try {
      const [d, y, b] = await Promise.all([listDepartments(), listAcademicYears(), listBatches()]);
      setDepartments(d); setYears(y); setBatches(b);
      if (!batchDeptId && d[0]) setBatchDeptId(d[0].id);
      if (!batchYearId && y[0]) setBatchYearId(y[0].id);
    } catch { /* optional */ }
  }

  async function handleCreateDepartment(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createDepartment({ name: deptName.trim(), code: deptCode.trim().toUpperCase() });
      toast.success("Department created.");
      setDeptName(""); setDeptCode("");
      await refreshMasterData();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Failed to create department."); }
  }
  async function handleCreateYear(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createAcademicYear({ name: yearName.trim(), is_active: true });
      toast.success("Academic year created.");
      setYearName("");
      await refreshMasterData();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Failed to create academic year."); }
  }
  async function handleCreateBatch(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createBatch({ department_id: batchDeptId, academic_year_id: batchYearId, name: batchName.trim() });
      toast.success("Batch created.");
      setBatchName("");
      await refreshMasterData();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Failed to create batch."); }
  }
  async function handleBulkImport(file: File | null) {
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const res = await bulkImportUsers(text);
      toast.success(`Imported ${res.length} user(s).`);
      await onRefresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Bulk import failed."); }
    finally { setImporting(false); }
  }

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      const urole = user.primary_role ?? user.roles?.[0];
      const matchesRole = roleFilter === "ALL" || urole === roleFilter;
      const matchesQuery =
        !q ||
        user.full_name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [users, roleFilter, search]);

  async function updateUser(
    userId: string,
    patch: { role?: UserRole; status?: AccountStatus }
  ) {
    setBusyUserId(userId);
    try {
      await apiFetch(`/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      toast.success("User permissions updated.");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update user.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          full_name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
          status: "ACTIVE",
          department: newDepartmentId,
        }),
      });
      toast.success(`Provisioned ${ROLE_LABELS[newRole]} account.`);
      setCreateOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create user.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      {pendingUsers.length > 0 && (
        <Alert className="border-amber-500/40 bg-amber-500/10">
          <ShieldAlert className="size-4 text-amber-600" />
          <AlertTitle>
            {pendingUsers.length} Pending Role Approval Request
            {pendingUsers.length > 1 ? "s" : ""}
          </AlertTitle>
          <AlertDescription className="mt-2 space-y-2">
            {pendingUsers.map((pending) => (
              <div
                key={pending.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2"
              >
                <div className="text-sm">
                  <span className="font-semibold">{pending.full_name}</span>{" "}
                  <span className="text-muted-foreground">({pending.email})</span>{" "}
                  <Badge variant="outline" className="ml-1">
                    Requested: {ROLE_LABELS[(pending.primary_role ?? pending.roles?.[0] ?? "STUDENT") as UserRole]}
                  </Badge>
                </div>
                {canMutate && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busyUserId === pending.id}
                      onClick={() => updateUser(pending.id, { status: "ACTIVE" })}
                    >
                      <Check className="mr-1 size-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busyUserId === pending.id}
                      onClick={() => updateUser(pending.id, { status: "REJECTED" })}
                    >
                      <X className="mr-1 size-3.5" />
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </AlertDescription>
        </Alert>
      )}

      <Card className="shadow-xs">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              User & RBAC Directory
            </CardTitle>
            <CardDescription>
              Govern Admin, Principal, HOD, Coordinator, Faculty/Mentor, and Student access levels
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Filter name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-48"
            />
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-9 w-40">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All roles</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
                <SelectItem value="PRINCIPAL">Principal</SelectItem>
                <SelectItem value="HOD">HOD</SelectItem>
                <SelectItem value="COORDINATOR">Coordinator</SelectItem>
                <SelectItem value="FACULTY">Faculty / Mentor</SelectItem>
                <SelectItem value="STUDENT">Student</SelectItem>
              </SelectContent>
            </Select>

            {canMutate && (
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <UserPlus className="mr-1.5 size-4" />
                    Provision User
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Provision New Account</DialogTitle>
                    <DialogDescription>
                      Create an active user for any of the 6 RBAC roles.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleCreateUser} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="prov-name">Full Name</Label>
                      <Input
                        id="prov-name"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="prov-email">Email</Label>
                      <Input
                        id="prov-email"
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Role</Label>
                        <Select
                          value={newRole}
                          onValueChange={(val) => setNewRole(val as UserRole)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ADMIN">Admin</SelectItem>
                            <SelectItem value="PRINCIPAL">Principal</SelectItem>
                            <SelectItem value="HOD">HOD</SelectItem>
                            <SelectItem value="COORDINATOR">Coordinator</SelectItem>
                            <SelectItem value="FACULTY">Faculty / Mentor</SelectItem>
                            <SelectItem value="STUDENT">Student</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="prov-dept">Department ID (optional)</Label>
                        <Input
                          id="prov-dept"
                          value={newDepartmentId}
                          onChange={(e) => setNewDepartmentId(e.target.value)}
                          placeholder="UUID from departments"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="prov-pass">Temporary Password (min 8 chars)</Label>
                      <Input
                        id="prov-pass"
                        type="password"
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                      />
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={creating}>
                        {creating && <Loader2 className="mr-2 size-4 animate-spin" />}
                        Create Account
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </CardHeader>

        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Department / Group</TableHead>
                  {canMutate && <TableHead className="text-right">Controls</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="font-medium">{user.full_name}</div>
                      <div className="text-xs text-muted-foreground">{user.email}</div>
                    </TableCell>
                    <TableCell>
                      {canMutate ? (
                        <Select
                          value={(user.primary_role ?? user.roles?.[0] ?? "STUDENT") as UserRole}
                          onValueChange={(val) => updateUser(user.id, { role: val as UserRole })}
                          disabled={busyUserId === user.id}
                        >
                          <SelectTrigger className="h-8 w-40 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ADMIN">Admin</SelectItem>
                            <SelectItem value="PRINCIPAL">Principal</SelectItem>
                            <SelectItem value="HOD">HOD</SelectItem>
                            <SelectItem value="COORDINATOR">Coordinator</SelectItem>
                            <SelectItem value="FACULTY">Faculty / Mentor</SelectItem>
                            <SelectItem value="STUDENT">Student</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="outline">{ROLE_LABELS[(user.primary_role ?? user.roles?.[0] ?? "STUDENT") as UserRole]}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={user.status === "ACTIVE" ? "default" : "secondary"}
                        className={
                          user.status === "PENDING"
                            ? "bg-amber-500/15 text-amber-600"
                            : user.status === "SUSPENDED" || user.status === "REJECTED"
                              ? "bg-rose-500/15 text-rose-600"
                              : ""
                        }
                      >
                        {user.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div>{user.department_name || "—"}</div>
                      {user.group_name && (
                        <div className="text-foreground font-medium">Group: {user.group_name}</div>
                      )}
                    </TableCell>
                    {canMutate && (
                      <TableCell className="text-right">
                        {user.status === "ACTIVE" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyUserId === user.id}
                            onClick={() => updateUser(user.id, { status: "SUSPENDED" })}
                          >
                            Suspend
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            disabled={busyUserId === user.id}
                            onClick={() => updateUser(user.id, { status: "ACTIVE" })}
                          >
                            Activate
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {canMutate && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="shadow-xs">
            <CardHeader><CardTitle className="text-base">Departments</CardTitle><CardDescription>Master data (Phase 1)</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleCreateDepartment} className="flex gap-2">
                <Input placeholder="Name" value={deptName} onChange={(e)=>setDeptName(e.target.value)} required />
                <Input placeholder="Code" value={deptCode} onChange={(e)=>setDeptCode(e.target.value)} className="w-24" required />
                <Button type="submit" size="sm">Add</Button>
              </form>
              <div className="max-h-32 overflow-auto text-xs text-muted-foreground space-y-1">
                {departments.map(d => <div key={d.id} className="flex justify-between"><span>{d.name}</span><span className="font-mono">{d.code}</span></div>)}
                {departments.length===0 && <div>No departments yet.</div>}
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-xs">
            <CardHeader><CardTitle className="text-base">Academic Years</CardTitle><CardDescription>Master data</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleCreateYear} className="flex gap-2">
                <Input placeholder="2026-2027" value={yearName} onChange={(e)=>setYearName(e.target.value)} required />
                <Button type="submit" size="sm">Add</Button>
              </form>
              <div className="max-h-32 overflow-auto text-xs text-muted-foreground space-y-1">
                {years.map(y => <div key={y.id}>{y.name}{y.is_active ? " (active)" : ""}</div>)}
                {years.length===0 && <div>No academic years yet.</div>}
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-xs">
            <CardHeader><CardTitle className="text-base">Batches</CardTitle><CardDescription>Department + year</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleCreateBatch} className="space-y-2">
                <Input placeholder="Batch name (e.g. CSE-A)" value={batchName} onChange={(e)=>setBatchName(e.target.value)} required />
                <Select value={batchDeptId} onValueChange={setBatchDeptId}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Department" /></SelectTrigger><SelectContent>{departments.map(d=><SelectItem key={d.id} value={d.id}>{d.code}</SelectItem>)}</SelectContent></Select>
                <Select value={batchYearId} onValueChange={setBatchYearId}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Academic year" /></SelectTrigger><SelectContent>{years.map(y=><SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent></Select>
                <Button type="submit" size="sm" disabled={!batchDeptId || !batchYearId}>Add Batch</Button>
              </form>
              <div className="max-h-24 overflow-auto text-xs text-muted-foreground space-y-1">
                {batches.map(b => <div key={b.id}>{b.name}</div>)}
                {batches.length===0 && <div>No batches yet.</div>}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {canMutate && (
        <Card className="shadow-xs">
          <CardHeader><CardTitle className="text-base">Bulk User Import (CSV)</CardTitle><CardDescription>Headers: email,full_name,password,role,status,roll_number</CardDescription></CardHeader>
          <CardContent className="flex items-center gap-3">
            <Input type="file" accept=".csv,text/csv" disabled={importing} onChange={(e)=>{ const f=e.target.files?.[0] ?? null; void handleBulkImport(f); e.currentTarget.value=""; }} />
            {importing && <Loader2 className="size-4 animate-spin" />}
          </CardContent>
        </Card>
      )}

      {auditLogs.length > 0 && (
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Recent RBAC & Audit Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {auditLogs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono">
                    {log.action}
                  </Badge>
                  <span className="text-muted-foreground">{log.details || log.target_id}</span>
                </div>
                <span className="text-muted-foreground">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
