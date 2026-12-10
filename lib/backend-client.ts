import type { AccountStatus, ProjectStatus, UserRole } from "@/lib/rbac";

export interface UserDto {
  id: string;
  email: string;
  full_name: string;
  status: AccountStatus;
  roles: UserRole[];
  primary_role?: UserRole | null;
  department_id?: string | null;
  department_name?: string | null;
  phone?: string | null;
  is_email_verified?: boolean;
  group_id?: string | null;
  group_name?: string | null;
  created_at: string;
}

export interface GroupMemberDto {
  id: string;
  group_id: string;
  user_id?: string | null;
  first_name: string;
  last_name: string;
  roll_no: string;
  email: string;
  contact: string;
  is_leader: boolean;
  created_at: string;
}

export interface ProjectDto {
  id: string;
  group_id: string;
  group_name?: string | null;
  title: string;
  abstract: string;
  domain?: string | null;
  status: ProjectStatus | string;
  guide_approved_by?: string | null;
  hod_approved_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GuideAllocationDto {
  id: string;
  group_id: string;
  faculty_id: string;
  faculty_name?: string | null;
  is_primary: boolean;
  approved_by_hod: boolean;
  created_at: string;
}

export interface GroupDto {
  id: string;
  name: string;
  join_code: string;
  department_id?: string | null;
  batch_id?: string | null;
  status: string;
  max_members: number;
  leader_id: string;
  members: GroupMemberDto[];
  projects: ProjectDto[];
  guide_allocations?: GuideAllocationDto[];
  created_at: string;
}

export interface StatusBreakdownDto { status: string; count: number }
export interface TrendPointDto { period: string; submissions: number; approvals: number }

export interface DashboardSummaryDto {
  role: UserRole | string;
  total_users: number;
  pending_approvals: number;
  total_groups: number;
  total_projects: number;
  submitted_projects: number;
  approved_projects: number;
  approval_rate: number;
  status_breakdown: StatusBreakdownDto[];
  trend: TrendPointDto[];
  recent_projects: ProjectDto[];
  groups: GroupDto[];
  mentors: UserDto[];
}

export interface AuditLogDto {
  id: string;
  actor_id?: string | null;
  action: string;
  target_type: string;
  target_id: string;
  details?: string | null;
  old_value?: Record<string, unknown> | null;
  new_value?: Record<string, unknown> | null;
  created_at: string;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const normalized = path.startsWith("/") ? path.slice(1) : path;
  const response = await fetch(`/api/backend/${normalized}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const err = (await response.json()) as { detail?: string };
      if (err.detail) message = err.detail;
    } catch {}
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}


export interface DepartmentDto { id: string; name: string; code: string; created_at: string }
export interface AcademicYearDto { id: string; name: string; is_active: boolean; created_at: string }
export interface BatchDto { id: string; department_id: string; academic_year_id: string; name: string; semester?: string | null; created_at: string }

export async function listDepartments() { return apiFetch<DepartmentDto[]>("/admin/departments?limit=200"); }
export async function createDepartment(payload: { name: string; code: string }) { return apiFetch<DepartmentDto>("/admin/departments", { method: "POST", body: JSON.stringify(payload) }); }
export async function listAcademicYears() { return apiFetch<AcademicYearDto[]>("/admin/academic-years?limit=200"); }
export async function createAcademicYear(payload: { name: string; is_active?: boolean }) { return apiFetch<AcademicYearDto>("/admin/academic-years", { method: "POST", body: JSON.stringify(payload) }); }
export async function listBatches() { return apiFetch<BatchDto[]>("/admin/batches?limit=200"); }
export async function createBatch(payload: { department_id: string; academic_year_id: string; name: string; semester?: string }) { return apiFetch<BatchDto>("/admin/batches", { method: "POST", body: JSON.stringify(payload) }); }
export async function bulkImportUsers(csvText: string) {
  return apiFetch<UserDto[]>("/admin/users/bulk-import", { method: "POST", body: JSON.stringify({ csv_text: csvText }) });
}
