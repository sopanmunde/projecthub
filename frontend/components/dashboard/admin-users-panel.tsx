"use client";

import * as React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, ShieldAlert, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { FilePickerButton } from "@/components/ui/file-picker";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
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
import { ConfirmationDialog } from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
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
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<UserDto | null>(null);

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

  const refreshMasterData = useCallback(async () => {
    try {
      const [d, y, b] = await Promise.all([
        listDepartments(),
        listAcademicYears(),
        listBatches(),
      ]);
      setDepartments(d);
      setYears(y);
      setBatches(b);
      setBatchDeptId((current) => current || d[0]?.id || "");
      setBatchYearId((current) => current || y[0]?.id || "");
    } catch {
      /* optional */
    }
  }, []);

  useEffect(() => {
    void refreshMasterData();
  }, [refreshMasterData]);

  async function handleCreateDepartment(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createDepartment({
        name: deptName.trim(),
        code: deptCode.trim().toUpperCase(),
      });
      toast.success("Department created.");
      setDeptName("");
      setDeptCode("");
      await refreshMasterData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create department."
      );
    }
  }

  async function handleCreateYear(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createAcademicYear({ name: yearName.trim(), is_active: true });
      toast.success("Academic year created.");
      setYearName("");
      await refreshMasterData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create academic year."
      );
    }
  }

  async function handleCreateBatch(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createBatch({
        department_id: batchDeptId,
        academic_year_id: batchYearId,
        name: batchName.trim(),
      });
      toast.success("Batch created.");
      setBatchName("");
      await refreshMasterData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create batch."
      );
    }
  }

  async function handleBulkImport(file: File | null) {
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const res = await bulkImportUsers(text);
      toast.success(`Imported ${res.length} user(s).`);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk import failed.");
    } finally {
      setImporting(false);
    }
  }

  const filteredUsers = useMemo(() => {
    if (roleFilter === "ALL") return users;
    return users.filter((user) => {
      const urole = user.primary_role ?? user.roles?.[0];
      return urole === roleFilter;
    });
  }, [users, roleFilter]);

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
      toast.error(
        error instanceof Error ? error.message : "Failed to update user."
      );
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
          department_id: newDepartmentId || null,
          is_primary: true,
        }),
      });
      toast.success(`Provisioned ${ROLE_LABELS[newRole]} account.`);
      setCreateOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create user."
      );
    } finally {
      setCreating(false);
    }
  }

  const columns: ColumnDef<UserDto>[] = [
    {
      accessorKey: "full_name",
      header: "User",
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{row.original.full_name}</div>
          <div className="text-xs text-muted-foreground">
            {row.original.email}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "primary_role",
      header: "Role",
      cell: ({ row }) => {
        const user = row.original;
        const primary = (user.primary_role ??
          user.roles?.[0] ??
          "STUDENT") as UserRole;
        return canMutate ? (
          <Select
            value={primary}
            onValueChange={(val) =>
              updateUser(user.id, { role: val as UserRole })
            }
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
          <Badge variant="outline">{ROLE_LABELS[primary]}</Badge>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "department_name",
      header: "Department / Group",
      cell: ({ row }) => (
        <div className="text-xs text-muted-foreground">
          <div>{row.original.department_name || "—"}</div>
          {row.original.group_name && (
            <div className="font-medium text-foreground">
              Group: {row.original.group_name}
            </div>
          )}
        </div>
      ),
    },
    ...(canMutate
      ? [
          {
            id: "controls",
            header: () => <div className="text-right">Controls</div>,
            cell: ({ row }) => {
              const user = row.original;
              return (
                <div className="text-right">
                  {user.status === "ACTIVE" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyUserId === user.id}
                      onClick={() => setSuspendTarget(user)}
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
                </div>
              );
            },
          } satisfies ColumnDef<UserDto>,
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {pendingUsers.length > 0 && (
        <Alert className="border-amber-500/40 bg-amber-500/10">
          <ShieldAlert className="size-4 text-amber-600" />
          <AlertTitle>
            {pendingUsers.length} Pending Role Approval Request
            {pendingUsers.length > 1 ? "s" : ""}
          </AlertTitle>
          <AlertDescription className="mt-2">
            <ItemGroup className="rounded-lg border bg-background">
              {pendingUsers.map((pending, idx) => (
                <React.Fragment key={pending.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle className="text-sm">
                        <span>{pending.full_name}</span>
                        <Badge variant="outline">
                          Requested:{" "}
                          {
                            ROLE_LABELS[
                              (pending.primary_role ??
                                pending.roles?.[0] ??
                                "STUDENT") as UserRole
                            ]
                          }
                        </Badge>
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {pending.email}
                      </ItemDescription>
                    </ItemContent>
                    {canMutate && (
                      <ItemActions>
                        <ButtonGroup>
                          <Button
                            size="sm"
                            disabled={busyUserId === pending.id}
                            onClick={() =>
                              updateUser(pending.id, { status: "ACTIVE" })
                            }
                          >
                            <Check className="mr-1 size-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyUserId === pending.id}
                            onClick={() =>
                              updateUser(pending.id, { status: "REJECTED" })
                            }
                          >
                            <X className="mr-1 size-3.5" />
                            Reject
                          </Button>
                        </ButtonGroup>
                      </ItemActions>
                    )}
                  </Item>
                  {idx < pendingUsers.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          </AlertDescription>
        </Alert>
      )}

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            User &amp; RBAC Directory
          </CardTitle>
          <CardDescription>
            Govern Admin, Principal, HOD, Coordinator, Faculty/Mentor, and
            Student access levels
          </CardDescription>
        </CardHeader>

        <CardContent>
          <DataTable
            columns={columns}
            data={filteredUsers}
            enableGlobalSearch
            searchPlaceholder="Filter name or email..."
            pageSize={10}
            emptyState={
              <EmptyState title="No users found" icon={Users} compact />
            }
            toolbar={
              <>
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
                      <form onSubmit={handleCreateUser}>
                        <FieldGroup className="gap-4">
                          <Field>
                            <FieldLabel htmlFor="prov-name">
                              Full Name
                            </FieldLabel>
                            <Input
                              id="prov-name"
                              value={newName}
                              onChange={(e) => setNewName(e.target.value)}
                              required
                            />
                          </Field>
                          <Field>
                            <FieldLabel htmlFor="prov-email">Email</FieldLabel>
                            <Input
                              id="prov-email"
                              type="email"
                              value={newEmail}
                              onChange={(e) => setNewEmail(e.target.value)}
                              required
                            />
                          </Field>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field>
                              <FieldLabel>Role</FieldLabel>
                              <Select
                                value={newRole}
                                onValueChange={(val) =>
                                  setNewRole(val as UserRole)
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="ADMIN">Admin</SelectItem>
                                  <SelectItem value="PRINCIPAL">
                                    Principal
                                  </SelectItem>
                                  <SelectItem value="HOD">HOD</SelectItem>
                                  <SelectItem value="COORDINATOR">
                                    Coordinator
                                  </SelectItem>
                                  <SelectItem value="FACULTY">
                                    Faculty / Mentor
                                  </SelectItem>
                                  <SelectItem value="STUDENT">
                                    Student
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </Field>
                            <Field>
                              <FieldLabel>Department (optional)</FieldLabel>
                              <Select
                                value={newDepartmentId || "NONE"}
                                onValueChange={(val) =>
                                  setNewDepartmentId(val === "NONE" ? "" : val)
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Department" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="NONE">
                                    No department
                                  </SelectItem>
                                  {departments.map((dept) => (
                                    <SelectItem key={dept.id} value={dept.id}>
                                      {dept.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </Field>
                          </div>
                          <Field>
                            <FieldLabel htmlFor="prov-pass">
                              Temporary Password (min 8 chars)
                            </FieldLabel>
                            <Input
                              id="prov-pass"
                              type="password"
                              minLength={8}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              required
                            />
                          </Field>
                          <DialogFooter>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setCreateOpen(false)}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" disabled={creating}>
                              {creating && <Spinner className="mr-2 size-4" />}
                              Create Account
                            </Button>
                          </DialogFooter>
                        </FieldGroup>
                      </form>
                    </DialogContent>
                  </Dialog>
                )}
              </>
            }
          />
        </CardContent>
      </Card>

      {canMutate && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="shadow-xs">
            <CardHeader>
              <CardTitle className="text-base">Departments</CardTitle>
              <CardDescription>Master data (Phase 1)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleCreateDepartment} className="flex gap-2">
                <Input
                  placeholder="Name"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  required
                />
                <Input
                  placeholder="Code"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  className="w-24"
                  required
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
              </form>
              <div className="max-h-32 space-y-1 overflow-auto text-xs text-muted-foreground">
                {departments.map((d) => (
                  <div key={d.id} className="flex justify-between">
                    <span>{d.name}</span>
                    <span className="font-mono">{d.code}</span>
                  </div>
                ))}
                {departments.length === 0 && <div>No departments yet.</div>}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-xs">
            <CardHeader>
              <CardTitle className="text-base">Academic Years</CardTitle>
              <CardDescription>Master data</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleCreateYear} className="flex gap-2">
                <Input
                  placeholder="2026-2027"
                  value={yearName}
                  onChange={(e) => setYearName(e.target.value)}
                  required
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
              </form>
              <div className="max-h-32 space-y-1 overflow-auto text-xs text-muted-foreground">
                {years.map((y) => (
                  <div key={y.id}>
                    {y.name}
                    {y.is_active ? " (active)" : ""}
                  </div>
                ))}
                {years.length === 0 && <div>No academic years yet.</div>}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-xs">
            <CardHeader>
              <CardTitle className="text-base">Batches</CardTitle>
              <CardDescription>Department + year</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleCreateBatch} className="space-y-2">
                <Input
                  placeholder="Batch name (e.g. CSE-A)"
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  required
                />
                <Select value={batchDeptId} onValueChange={setBatchDeptId}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={batchYearId} onValueChange={setBatchYearId}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Academic year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!batchDeptId || !batchYearId}
                >
                  Add Batch
                </Button>
              </form>
              <div className="max-h-24 space-y-1 overflow-auto text-xs text-muted-foreground">
                {batches.map((b) => (
                  <div key={b.id}>{b.name}</div>
                ))}
                {batches.length === 0 && <div>No batches yet.</div>}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {canMutate && (
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-base">Bulk User Import (CSV)</CardTitle>
            <CardDescription>
              Headers: email,full_name,password,role,status,roll_number
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-3">
            <FilePickerButton
              accept=".csv,text/csv"
              disabled={importing}
              label={importing ? "Importing..." : "Choose CSV File"}
              onFileSelect={(f) => {
                if (f) void handleBulkImport(f);
              }}
            />
            {importing && <Spinner className="size-4" />}
          </CardContent>
        </Card>
      )}

      {auditLogs.length > 0 && (
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Recent RBAC &amp; Audit Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ItemGroup className="rounded-lg border">
              {auditLogs.slice(0, 10).map((log, idx) => (
                <React.Fragment key={log.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle className="text-xs">
                        <Badge variant="outline" className="font-mono">
                          {log.action}
                        </Badge>
                        <span className="font-normal text-muted-foreground">
                          {log.details || log.target_id}
                        </span>
                      </ItemTitle>
                    </ItemContent>
                    <ItemActions className="text-xs text-muted-foreground">
                      {new Date(log.created_at).toLocaleString()}
                    </ItemActions>
                  </Item>
                  {idx < Math.min(10, auditLogs.length) - 1 && (
                    <ItemSeparator />
                  )}
                </React.Fragment>
              ))}
            </ItemGroup>
          </CardContent>
        </Card>
      )}

      <ConfirmationDialog
        open={Boolean(suspendTarget)}
        onOpenChange={(open) => !open && setSuspendTarget(null)}
        title="Suspend User Account?"
        description={`Suspending ${suspendTarget?.full_name} prevents them from signing in until re-activated.`}
        confirmLabel="Suspend User"
        destructive
        loading={Boolean(busyUserId)}
        onConfirm={async () => {
          if (suspendTarget) {
            await updateUser(suspendTarget.id, { status: "SUSPENDED" });
          }
        }}
      />
    </div>
  );
}
