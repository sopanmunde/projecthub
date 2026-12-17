"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertCircle,
  ArrowUpDown,
  Building2,
  CalendarClock,
  CheckCircle2,
  Plus,
  Scale,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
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
import { Stepper } from "@/components/ui/stepper";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmationDialog,
  ConfirmationDialogTrigger,
} from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { SquircleIcon, type IconTone } from "@/components/dashboard/shared/icon-badge";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import {
  apiFetch,
  bulkImportUsers,
  createAcademicYear,
  createBatch,
  createDepartment,
  workspaceApi,
  type AcademicYearDto,
  type BatchDto,
  type DepartmentComparisonDto,
  type DepartmentDto,
  type RubricTemplateDto,
  type UserDto,
} from "@/lib/backend-client";
import { ROLE_LABELS, type AccountStatus, type UserRole } from "@/lib/rbac";

const ALL_ROLES: UserRole[] = [
  "ADMIN",
  "PRINCIPAL",
  "HOD",
  "COORDINATOR",
  "FACULTY",
  "STUDENT",
];

/* -------------------------------------------------------------------------- */
/* User and Role Management                                                   */
/* -------------------------------------------------------------------------- */

interface AdminUsersDirectoryPanelProps {
  users: UserDto[];
  departments: DepartmentDto[];
  canMutate: boolean;
  compact?: boolean;
  onRefresh: () => void | Promise<void>;
}

export function AdminUsersDirectoryPanel({
  users,
  departments,
  canMutate,
  compact = false,
  onRefresh,
}: AdminUsersDirectoryPanelProps) {
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [deptFilter, setDeptFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<UserDto | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Password123!");
  const [role, setRole] = useState<UserRole>("FACULTY");
  const [deptId, setDeptId] = useState<string>("NONE");

  const filtered = useMemo(() => {
    const base = users.filter((u) => {
      if (roleFilter !== "ALL" && !u.roles.includes(roleFilter as UserRole))
        return false;
      if (deptFilter !== "ALL" && (u.department_id ?? "NONE") !== deptFilter)
        return false;
      return true;
    });
    return compact ? base.slice(0, 6) : base;
  }, [users, roleFilter, deptFilter, compact]);

  async function handleUpdateUser(
    userId: string,
    patch: { status?: AccountStatus; primary_role?: UserRole; roles?: UserRole[] }
  ) {
    setBusyId(userId);
    try {
      await apiFetch<UserDto>(`/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      toast.success("User account updated.");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update user."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch<UserDto>("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role,
          department_id: deptId === "NONE" ? null : deptId,
          status: "ACTIVE",
        }),
      });
      toast.success("User created.");
      setCreateOpen(false);
      setFullName("");
      setEmail("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create user."
      );
    } finally {
      setCreating(false);
    }
  }

  const columns: ColumnDef<UserDto>[] = [
    {
      accessorKey: "full_name",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          User
          <ArrowUpDown className="ml-1.5 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => {
        const u = row.original;
        const primary = u.primary_role ?? u.roles[0] ?? "STUDENT";
        return (
          <HoverCard>
            <HoverCardTrigger asChild>
              <div className="cursor-default">
                <div className="text-xs font-medium">{u.full_name}</div>
                <div className="text-xs text-muted-foreground">
                  {u.email}
                </div>
              </div>
            </HoverCardTrigger>
            <HoverCardContent className="w-72 space-y-1.5 text-xs">
              <p className="font-semibold">{u.full_name}</p>
              <p className="text-muted-foreground">{u.email}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Badge variant="outline">{ROLE_LABELS[primary]}</Badge>
                <StatusBadge status={u.status} />
                {u.department_name && (
                  <Badge variant="secondary">{u.department_name}</Badge>
                )}
              </div>
              {u.group_name && (
                <p className="text-xs text-muted-foreground">
                  Group: {u.group_name}
                </p>
              )}
            </HoverCardContent>
          </HoverCard>
        );
      },
    },
    {
      accessorKey: "primary_role",
      header: "Role",
      cell: ({ row }) => {
        const u = row.original;
        const primary = u.primary_role ?? u.roles[0] ?? "STUDENT";
        return canMutate ? (
          <Select
            value={primary}
            disabled={busyId === u.id}
            onValueChange={(nextRole) =>
              handleUpdateUser(u.id, {
                primary_role: nextRole as UserRole,
                roles: [nextRole as UserRole],
              })
            }
          >
            <SelectTrigger className="h-7 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALL_ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABELS[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Badge variant="outline" className="text-xs">
            {ROLE_LABELS[primary]}
          </Badge>
        );
      },
    },
    {
      accessorKey: "department_name",
      header: "Department",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.department_name ?? "Institution"}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    ...(canMutate
      ? [
          {
            id: "actions",
            header: () => <div className="text-right">Actions</div>,
            cell: ({ row }) => {
              const u = row.original;
              const isSuspended =
                u.status === "SUSPENDED" || u.status === "REJECTED";
              if (u.status === "PENDING") {
                return (
                  <div className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={busyId === u.id}
                      onClick={() =>
                        handleUpdateUser(u.id, { status: "ACTIVE" })
                      }
                    >
                      Approve
                    </Button>
                  </div>
                );
              }
              return (
                <div className="text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    className={`h-7 text-xs ${isSuspended ? "text-emerald-600" : "text-destructive"}`}
                    disabled={busyId === u.id}
                    onClick={() => {
                      if (isSuspended) {
                        void handleUpdateUser(u.id, { status: "ACTIVE" });
                      } else {
                        setSuspendTarget(u);
                      }
                    }}
                  >
                    {isSuspended ? "Enable" : "Disable"}
                  </Button>
                </div>
              );
            },
          } satisfies ColumnDef<UserDto>,
        ]
      : []),
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={filtered}
        enableGlobalSearch
        searchPlaceholder="Search name, email, dept..."
        pageSize={compact ? 6 : 10}
        emptyState={
          <EmptyState
            title="No users match your filter"
            icon={Users}
            compact
          />
        }
        toolbar={
          <>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-9 w-36 text-xs">
                <SelectValue placeholder="All roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All roles</SelectItem>
                {ALL_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="h-9 w-40 text-xs">
                <SelectValue placeholder="All departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canMutate && (
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="h-9 text-xs">
                    <UserPlus className="mr-1.5 size-3.5" />
                    Create User
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create User Account</DialogTitle>
                    <DialogDescription>
                      Assign role, department, and initial password.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleCreateUser}>
                    <FieldGroup className="gap-4">
                      <Field>
                        <FieldLabel htmlFor="dir-name">Full Name</FieldLabel>
                        <Input
                          id="dir-name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          required
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="dir-email">Email</FieldLabel>
                        <Input
                          id="dir-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field>
                          <FieldLabel>Role</FieldLabel>
                          <Select
                            value={role}
                            onValueChange={(v) => setRole(v as UserRole)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ALL_ROLES.map((r) => (
                                <SelectItem key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </Field>
                        <Field>
                          <FieldLabel>Department</FieldLabel>
                          <Select value={deptId} onValueChange={setDeptId}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NONE">Global / None</SelectItem>
                              {departments.map((d) => (
                                <SelectItem key={d.id} value={d.id}>
                                  {d.code}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </Field>
                      </div>
                      <Field>
                        <FieldLabel htmlFor="dir-pass">
                          Temporary Password
                        </FieldLabel>
                        <Input
                          id="dir-pass"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          minLength={8}
                          required
                        />
                      </Field>
                      <DialogFooter>
                        <Button type="submit" disabled={creating}>
                          {creating && <Spinner className="mr-2 size-4" />}
                          Save User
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

      <ConfirmationDialog
        open={suspendTarget !== null}
        onOpenChange={(open) => !open && setSuspendTarget(null)}
        title="Disable User Account?"
        description={`Disabling ${suspendTarget?.full_name} (${suspendTarget?.email}) will immediately revoke portal access until re-enabled.`}
        confirmLabel="Disable Account"
        destructive
        loading={Boolean(busyId)}
        onConfirm={async () => {
          if (suspendTarget) {
            await handleUpdateUser(suspendTarget.id, { status: "SUSPENDED" });
          }
        }}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Bulk Import (CSV -> Preview -> Fix Errors -> Confirm)                      */
/* -------------------------------------------------------------------------- */

interface ParsedCsvRow {
  id: number;
  email: string;
  full_name: string;
  password: string;
  role: string;
  status: string;
  roll_number: string;
}

const VALID_IMPORT_ROLES = new Set(["STUDENT", "FACULTY", "COORDINATOR", "HOD"]);

function validateCsvRow(row: ParsedCsvRow): string | null {
  if (!row.email.includes("@")) return "Invalid email";
  if (row.full_name.trim().length < 2) return "Name required";
  if (row.password.trim().length < 8) return "Password min 8 chars";
  if (!VALID_IMPORT_ROLES.has(row.role.trim().toUpperCase()))
    return "Invalid role";
  return null;
}

export function BulkImportPanel({
  compact = false,
  onRefresh,
}: {
  compact?: boolean;
  onRefresh: () => void | Promise<void>;
}) {
  const [rawCsv, setRawCsv] = useState(
    "email,full_name,password,role,status,roll_number\nnew.faculty@prakalp.edu,Dr. Priya Nair,Password123!,FACULTY,ACTIVE,\nnew.student@prakalp.edu,Rohan Deshpande,Password123!,STUDENT,ACTIVE,CSE-2026-101"
  );
  const [rows, setRows] = useState<ParsedCsvRow[]>([]);
  const [submitting, setSubmitting] = useState(false);

  function parseCsv(text: string) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      toast.error("Provide a header row plus at least one data row.");
      return;
    }
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const parsed: ParsedCsvRow[] = lines.slice(1).map((line, idx) => {
      const cols = line.split(",").map((c) => c.trim());
      const get = (key: string, fallback = "") => {
        const i = headers.indexOf(key);
        return i >= 0 && cols[i] !== undefined ? cols[i] : fallback;
      };
      return {
        id: idx + 1,
        email: get("email"),
        full_name: get("full_name"),
        password: get("password", "Password123!"),
        role: (get("role", "STUDENT") || "STUDENT").toUpperCase(),
        status: (get("status", "ACTIVE") || "ACTIVE").toUpperCase(),
        roll_number: get("roll_number"),
      };
    });
    setRows(parsed);
  }

  function updateCell(id: number, key: keyof ParsedCsvRow, value: string) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [key]: value } : r))
    );
  }

  const errorCount = rows.filter((r) => validateCsvRow(r) !== null).length;
  const currentStep = rows.length === 0 ? 0 : errorCount > 0 ? 1 : 2;

  async function handleConfirmImport() {
    if (rows.length === 0) {
      parseCsv(rawCsv);
      return;
    }
    if (errorCount > 0) {
      toast.error(
        `Fix ${errorCount} validation error(s) in preview before importing.`
      );
      return;
    }
    setSubmitting(true);
    try {
      const header = "email,full_name,password,role,status,roll_number";
      const body = rows.map(
        (r) =>
          `${r.email.trim()},${r.full_name.trim()},${r.password.trim()},${r.role.trim().toUpperCase()},${r.status.trim().toUpperCase()},${r.roll_number.trim()}`
      );
      const imported = await bulkImportUsers([header, ...body].join("\n"));
      toast.success(`Imported ${imported.length} account(s).`);
      setRows([]);
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Bulk import failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Stepper
        steps={["Load CSV", "Validate & Fix", "Confirm Import"]}
        value={currentStep}
      />

      <div className="flex flex-wrap items-center gap-2">
        <FilePickerButton
          accept=".csv,text/csv"
          label="Load CSV File"
          onFileSelect={(f) => {
            if (!f) return;
            const reader = new FileReader();
            reader.onload = () => {
              const text = String(reader.result ?? "");
              setRawCsv(text);
              parseCsv(text);
            };
            reader.readAsText(f);
          }}
        />
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs"
          onClick={() => parseCsv(rawCsv)}
        >
          Preview CSV Rows
        </Button>
        {rows.length > 0 && (
          <Button
            size="sm"
            className="ml-auto h-8 text-xs"
            disabled={submitting || errorCount > 0}
            onClick={handleConfirmImport}
          >
            {submitting ? (
              <Spinner className="mr-1.5 size-3.5" />
            ) : (
              <Upload className="mr-1.5 size-3.5" />
            )}
            Confirm Import ({rows.length})
          </Button>
        )}
      </div>

      <Textarea
        rows={compact ? 3 : 5}
        value={rawCsv}
        onChange={(e) => setRawCsv(e.target.value)}
        className="border-border bg-card/80 dark:bg-muted/30 font-mono text-xs shadow-xs"
        placeholder="email,full_name,password,role,status,roll_number"
      />

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Roll No</TableHead>
                <TableHead>Validation</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const err = validateCsvRow(row);
                return (
                  <TableRow
                    key={row.id}
                    className={err ? "bg-destructive/5" : ""}
                  >
                    <TableCell>
                      <Input
                        value={row.email}
                        onChange={(e) =>
                          updateCell(row.id, "email", e.target.value)
                        }
                        className="h-7 min-w-[160px] text-xs"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        value={row.full_name}
                        onChange={(e) =>
                          updateCell(row.id, "full_name", e.target.value)
                        }
                        className="h-7 min-w-[130px] text-xs"
                      />
                    </TableCell>
                    <TableCell>
                      <Select
                        value={row.role}
                        onValueChange={(v) => updateCell(row.id, "role", v)}
                      >
                        <SelectTrigger className="h-7 w-28 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["STUDENT", "FACULTY", "COORDINATOR", "HOD"].map(
                            (r) => (
                              <SelectItem key={r} value={r}>
                                {r}
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Input
                        value={row.roll_number}
                        onChange={(e) =>
                          updateCell(row.id, "roll_number", e.target.value)
                        }
                        className="h-7 w-28 text-xs"
                      />
                    </TableCell>
                    <TableCell>
                      {err ? (
                        <Badge
                          variant="destructive"
                          className="gap-1 text-xs"
                        >
                          <AlertCircle className="size-3" /> {err}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="gap-1 text-xs text-emerald-600 dark:text-emerald-400"
                        >
                          <CheckCircle2 className="size-3" /> Ready
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-destructive"
                        onClick={() =>
                          setRows((prev) =>
                            prev.filter((r) => r.id !== row.id)
                          )
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Departments & Academic Years                                               */
/* -------------------------------------------------------------------------- */

export function DepartmentsSetupPanel({
  departments,
  deptSummary,
  canCreate = false,
  onRefresh,
  onSelectDepartment,
}: {
  departments: DepartmentDto[];
  deptSummary: DepartmentComparisonDto[];
  canCreate?: boolean;
  onRefresh: () => void | Promise<void>;
  onSelectDepartment?: (deptId: string) => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [hodName, setHodName] = useState("");
  const [hodEmail, setHodEmail] = useState("");
  const [hodPassword, setHodPassword] = useState("Password123!");
  const [saving, setSaving] = useState(false);

  async function handleCreateDeptAndHod(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;
    setSaving(true);
    try {
      const created = await createDepartment({
        name: name.trim(),
        code: code.trim().toUpperCase(),
      });
      if (hodName.trim() && hodEmail.trim()) {
        await apiFetch<UserDto>("/admin/users", {
          method: "POST",
          body: JSON.stringify({
            full_name: hodName.trim(),
            email: hodEmail.trim(),
            password: hodPassword,
            role: "HOD",
            department_id: created.id,
            status: "ACTIVE",
          }),
        });
      }
      toast.success(
        "Department created" + (hodEmail.trim() ? " with HOD account." : ".")
      );
      setName("");
      setCode("");
      setHodName("");
      setHodEmail("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create department."
      );
    } finally {
      setSaving(false);
    }
  }

  const [hodFilter, setHodFilter] = useState<"ALL" | "ASSIGNED" | "UNASSIGNED">("ALL");

  const filteredDepts = useMemo(() => {
    if (hodFilter === "ASSIGNED") return deptSummary.filter((d) => d.hod_names.length > 0);
    if (hodFilter === "UNASSIGNED") return deptSummary.filter((d) => d.hod_names.length === 0);
    return deptSummary;
  }, [deptSummary, hodFilter]);

  const DEPT_TONES: IconTone[] = ["blue", "emerald", "violet", "amber", "rose"];

  const columns: ColumnDef<DepartmentComparisonDto>[] = [
    {
      accessorKey: "name",
      header: "Department",
      cell: ({ row }) => {
        const tone = DEPT_TONES[row.index % DEPT_TONES.length];
        return (
          <div className="flex items-center gap-3">
            <SquircleIcon icon={Building2} tone={tone} size="sm" />
            <div>
              <div className="font-medium text-sm leading-tight">
                {row.original.name}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Badge variant="outline" className="h-4 px-1.5 font-mono text-[10px]">
                  {row.original.code}
                </Badge>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "hod_names",
      header: "HOD(s)",
      cell: ({ row }) =>
        row.original.hod_names.length > 0 ? (
          <Badge variant="outline" className="gap-1 bg-emerald-500/15 text-emerald-500 border-emerald-500/20 text-xs">
            <CheckCircle2 className="size-3" />
            {row.original.hod_names.join(", ")}
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1 bg-amber-500/15 text-amber-500 border-amber-500/20 text-xs">
            <AlertCircle className="size-3" />
            Unassigned
          </Badge>
        ),
    },
    {
      accessorKey: "total_groups",
      header: "Groups",
      cell: ({ row }) => (
        <Badge variant="secondary" className="font-mono text-xs tabular-nums">
          {row.original.total_groups}
        </Badge>
      ),
    },
    {
      accessorKey: "total_projects",
      header: "Projects",
      cell: ({ row }) => (
        <Badge variant="secondary" className="font-mono text-xs tabular-nums">
          {row.original.total_projects}
        </Badge>
      ),
    },
    {
      accessorKey: "overdue_milestones",
      header: "Overdue",
      cell: ({ row }) =>
        row.original.overdue_milestones > 0 ? (
          <Badge variant="outline" className="bg-rose-500/15 text-rose-500 border-rose-500/20 text-xs tabular-nums">
            {row.original.overdue_milestones} overdue
          </Badge>
        ) : (
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-xs tabular-nums">
            On track
          </Badge>
        ),
    },
    {
      id: "results",
      header: "Locked / Published",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5 text-xs">
          <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
            {row.original.locked_results} locked
          </Badge>
          <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20 font-mono text-[11px] tabular-nums">
            {row.original.published_results} pub
          </Badge>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {canCreate && (
        <WireframeCard
          title="Create department and HOD account"
          subtitle="Quick setup for a new department"
          highlighted
        >
          <form onSubmit={handleCreateDeptAndHod}>
            <FieldGroup className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <Field className="md:col-span-2">
                <FieldLabel htmlFor="dept-name" className="text-xs">
                  Department Name
                </FieldLabel>
                <Input
                  id="dept-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Mechanical Engineering"
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="dept-code" className="text-xs">
                  Code
                </FieldLabel>
                <Input
                  id="dept-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="MECH"
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="dept-hod-name" className="text-xs">
                  HOD Name (optional)
                </FieldLabel>
                <Input
                  id="dept-hod-name"
                  value={hodName}
                  onChange={(e) => setHodName(e.target.value)}
                  placeholder="Dr. K. Deshmukh"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="dept-hod-email" className="text-xs">
                  HOD Email (optional)
                </FieldLabel>
                <Input
                  id="dept-hod-email"
                  type="email"
                  value={hodEmail}
                  onChange={(e) => setHodEmail(e.target.value)}
                  placeholder="hod.mech@prakalp.edu"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="dept-hod-pass" className="text-xs">
                  HOD Password
                </FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="dept-hod-pass"
                    value={hodPassword}
                    onChange={(e) => setHodPassword(e.target.value)}
                  />
                  <Button type="submit" disabled={saving} className="shrink-0">
                    {saving ? (
                      <Spinner className="mr-1 size-4" />
                    ) : (
                      <Plus className="mr-1 size-4" />
                    )}
                    Create
                  </Button>
                </div>
              </Field>
            </FieldGroup>
          </form>
        </WireframeCard>
      )}

      <WireframeCard
        title="Departments"
        subtitle="Progress, HOD assignments, and overdue milestones"
        metric={departments.length}
      >
        <DataTable
          columns={columns}
          data={filteredDepts}
          enableGlobalSearch
          enableRowSelection
          enableColumnVisibility
          searchPlaceholder="Search department or HOD..."
          toolbar={
            <Select value={hodFilter} onValueChange={(v) => setHodFilter(v as "ALL" | "ASSIGNED" | "UNASSIGNED")}>
              <SelectTrigger className="h-9 w-40 text-xs">
                <SelectValue placeholder="HOD Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Branches</SelectItem>
                <SelectItem value="ASSIGNED">HOD Assigned</SelectItem>
                <SelectItem value="UNASSIGNED">HOD Unassigned</SelectItem>
              </SelectContent>
            </Select>
          }
          onRowClick={
            onSelectDepartment ? (d) => onSelectDepartment(d.id) : undefined
          }
          emptyState={
            <EmptyState
              title="No departments configured yet"
              icon={Building2}
              compact
            />
          }
        />
      </WireframeCard>
    </div>
  );
}

export function AcademicYearsBatchesPanel({
  years,
  batches,
  departments,
  onRefresh,
}: {
  years: AcademicYearDto[];
  batches: BatchDto[];
  departments: DepartmentDto[];
  onRefresh: () => void | Promise<void>;
}) {
  const [yearName, setYearName] = useState("");
  const [batchName, setBatchName] = useState("");
  const [semester, setSemester] = useState("VIII");
  const [deptId, setDeptId] = useState(departments[0]?.id ?? "");
  const [yearId, setYearId] = useState(years[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  async function handleAddYear(e: React.FormEvent) {
    e.preventDefault();
    if (!yearName.trim()) return;
    setSaving(true);
    try {
      await createAcademicYear({ name: yearName.trim(), is_active: true });
      toast.success("Academic year added.");
      setYearName("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to add academic year."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddBatch(e: React.FormEvent) {
    e.preventDefault();
    const targetDept = deptId || departments[0]?.id;
    const targetYear = yearId || years[0]?.id;
    if (!targetDept || !targetYear || !batchName.trim()) return;
    setSaving(true);
    try {
      await createBatch({
        department_id: targetDept,
        academic_year_id: targetYear,
        name: batchName.trim(),
        semester: semester.trim(),
      });
      toast.success("Batch added.");
      setBatchName("");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add batch.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <WireframeCard
        title="Academic years"
        subtitle="Configure active academic terms"
        metric={years.length}
      >
        <form onSubmit={handleAddYear} className="flex gap-2">
          <Input
            value={yearName}
            onChange={(e) => setYearName(e.target.value)}
            placeholder="e.g. 2026-2027"
            required
          />
          <Button type="submit" size="sm" disabled={saving}>
            {saving && <Spinner className="mr-1.5 size-3.5" />}
            Add Year
          </Button>
        </form>
        {years.length === 0 ? (
          <EmptyState
            title="No academic years configured"
            icon={CalendarClock}
            compact
          />
        ) : (
          <ItemGroup className="rounded-lg border">
            {years.map((y, idx) => (
              <React.Fragment key={y.id}>
                <Item size="sm">
                  <ItemContent>
                    <ItemTitle className="text-xs">{y.name}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Badge variant={y.is_active ? "default" : "secondary"}>
                      {y.is_active ? "Active" : "Archived"}
                    </Badge>
                  </ItemActions>
                </Item>
                {idx < years.length - 1 && <ItemSeparator />}
              </React.Fragment>
            ))}
          </ItemGroup>
        )}
      </WireframeCard>

      <WireframeCard
        title="Active batches"
        subtitle="Department cohorts per academic year"
        metric={batches.length}
      >
        <form onSubmit={handleAddBatch} className="grid grid-cols-2 gap-2">
          <Select
            value={deptId || departments[0]?.id || ""}
            onValueChange={setDeptId}
          >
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
          <Select
            value={yearId || years[0]?.id || ""}
            onValueChange={setYearId}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Academic Year" />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y.id} value={y.id}>
                  {y.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={batchName}
            onChange={(e) => setBatchName(e.target.value)}
            placeholder="Batch e.g. CSE-B"
            className="h-8 text-xs"
            required
          />
          <div className="flex gap-2">
            <Input
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="SEM-8"
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" className="h-8 text-xs" disabled={saving}>
              Add
            </Button>
          </div>
        </form>
        {batches.length === 0 ? (
          <EmptyState title="No batches configured" compact />
        ) : (
          <ItemGroup className="rounded-lg border">
            {batches.map((b, idx) => {
              const dName =
                departments.find((d) => d.id === b.department_id)?.code ??
                "DEPT";
              const yName =
                years.find((y) => y.id === b.academic_year_id)?.name ?? "";
              return (
                <React.Fragment key={b.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle className="text-xs">
                        {b.name} ({dName})
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {b.semester ?? "—"} · {yName}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  {idx < batches.length - 1 && <ItemSeparator />}
                </React.Fragment>
              );
            })}
          </ItemGroup>
        )}
      </WireframeCard>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Rubric Templates                                                           */
/* -------------------------------------------------------------------------- */

export function RubricsManagerPanel({
  rubrics,
  departments,
  canManage = true,
  onRefresh,
}: {
  rubrics: RubricTemplateDto[];
  departments: DepartmentDto[];
  canManage?: boolean;
  onRefresh: () => void | Promise<void>;
}) {
  const [name, setName] = useState("");
  const [deptId, setDeptId] = useState("ALL");
  const [criteriaText, setCriteriaText] = useState(
    "Innovation:25, Architecture:25, Implementation:30, Documentation:20"
  );
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const criteria: Record<string, number> = {};
    for (const part of criteriaText.split(",")) {
      const [k, v] = part.split(":").map((s) => s.trim());
      if (k && v && !Number.isNaN(Number(v))) criteria[k] = Number(v);
    }
    if (!Object.keys(criteria).length) {
      toast.error("Enter criteria as Name:Marks comma-separated pairs.");
      return;
    }
    setSaving(true);
    try {
      await workspaceApi.createRubric({
        department_id: deptId === "ALL" ? null : deptId,
        name: name.trim(),
        criteria,
      });
      toast.success("Rubric template saved.");
      setName("");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save rubric."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await workspaceApi.deleteRubric(id);
      toast.success("Rubric deleted.");
      await onRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete rubric."
      );
    }
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <WireframeCard
          title="Create rubric template"
          subtitle="Define weighted evaluation criteria per department"
          highlighted
        >
          <form onSubmit={handleCreate}>
            <FieldGroup className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <Field>
                <FieldLabel htmlFor="rubric-name" className="text-xs">
                  Template Name
                </FieldLabel>
                <Input
                  id="rubric-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Final Jury Rubric"
                  required
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Department</FieldLabel>
                <Select value={deptId} onValueChange={setDeptId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Departments</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.code} — {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field className="md:col-span-2">
                <FieldLabel htmlFor="rubric-crit" className="text-xs">
                  Criteria (Name:MaxMarks, comma-separated)
                </FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="rubric-crit"
                    value={criteriaText}
                    onChange={(e) => setCriteriaText(e.target.value)}
                    required
                  />
                  <Button type="submit" disabled={saving}>
                    {saving && <Spinner className="mr-1.5 size-3.5" />}
                    Save
                  </Button>
                </div>
              </Field>
            </FieldGroup>
          </form>
        </WireframeCard>
      )}

      <WireframeCard
        title="Rubric templates"
        subtitle="Evaluation schemas used by faculty guides and review panels"
        metric={rubrics.length}
      >
        {rubrics.length === 0 ? (
          <EmptyState
            title="No rubric templates yet"
            icon={Scale}
            compact
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {rubrics.map((r, rIdx) => {
              const rubricTone: IconTone = (["emerald", "blue", "violet", "amber"] as IconTone[])[rIdx % 4];
              const barColors = [
                "bg-emerald-500",
                "bg-blue-500",
                "bg-violet-500",
                "bg-amber-500",
                "bg-rose-500",
              ];
              return (
                <div key={r.id} className="rounded-xl border bg-card p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <SquircleIcon icon={Scale} tone={rubricTone} size="md" />
                      <div>
                        <h4 className="font-semibold text-sm">{r.name}</h4>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="text-[11px]">
                            {r.department_name || "All Departments"}
                          </Badge>
                          <Badge variant="secondary" className="font-mono text-[11px]">
                            Total {r.max_total} pts
                          </Badge>
                        </div>
                      </div>
                    </div>
                    {canManage && (
                      <ConfirmationDialogTrigger
                        title="Delete Rubric Template?"
                        description={`Delete "${r.name}"? Existing evaluations will keep their recorded scores, but this template will no longer be selectable.`}
                        confirmLabel="Delete"
                        destructive
                        onConfirm={() => handleDelete(r.id)}
                      >
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-destructive"
                          aria-label={`Delete ${r.name}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </ConfirmationDialogTrigger>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {Object.entries(r.criteria).map(([crit, pts], cIdx) => {
                      const pct = r.max_total > 0 ? Math.round((Number(pts) / r.max_total) * 100) : 0;
                      return (
                        <div key={crit} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium">{crit}</span>
                            <span className="font-mono text-muted-foreground tabular-nums">
                              {pts} pts ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full ${barColors[cIdx % barColors.length]}`}
                              style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </WireframeCard>
    </div>
  );
}
