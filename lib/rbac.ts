export type UserRole = "ADMIN" | "PRINCIPAL" | "HOD" | "COORDINATOR" | "FACULTY" | "STUDENT";

export type AccountStatus = "ACTIVE" | "PENDING" | "REJECTED" | "SUSPENDED";

export type ProjectStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_GUIDE_REVIEW"
  | "CHANGES_REQUESTED"
  | "HOD_REVIEW"
  | "APPROVED"
  | "IN_PROGRESS"
  | "REVIEW_SCHEDULED"
  | "EVALUATED"
  | "LOCKED"
  | "PUBLISHED"
  | "CLOSED";

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Admin",
  PRINCIPAL: "Principal",
  HOD: "HOD",
  COORDINATOR: "Coordinator",
  FACULTY: "Faculty Guide",
  STUDENT: "Student",
};

export const ROLE_HOME: Record<UserRole, string> = {
  ADMIN: "/dashboard/admin",
  PRINCIPAL: "/dashboard/principal",
  HOD: "/dashboard/hod",
  COORDINATOR: "/dashboard/coordinator",
  FACULTY: "/dashboard/mentor",
  STUDENT: "/dashboard/student",
};

export function getRoleHome(role?: UserRole | null): string {
  if (!role) return "/sign-in";
  return ROLE_HOME[role] ?? "/dashboard/student";
}

const ROUTE_ROLE_MATRIX: Array<{ prefix: string; roles: UserRole[] }> = [
  { prefix: "/dashboard/admin", roles: ["ADMIN"] },
  { prefix: "/dashboard/principal", roles: ["PRINCIPAL", "ADMIN"] },
  { prefix: "/dashboard/hod", roles: ["HOD", "ADMIN"] },
  { prefix: "/dashboard/coordinator", roles: ["COORDINATOR", "HOD", "ADMIN"] },
  { prefix: "/dashboard/mentor", roles: ["FACULTY", "PRINCIPAL", "HOD", "COORDINATOR", "ADMIN"] },
  { prefix: "/dashboard/student", roles: ["STUDENT", "ADMIN"] },
  { prefix: "/appform", roles: ["STUDENT", "ADMIN"] },
];

export function hasAnyRole(roles: UserRole[] | undefined, allowed: UserRole[]): boolean {
  if (!roles?.length) return false;
  return roles.some((role) => allowed.includes(role));
}

export function canAccessRoute(roleOrRoles: UserRole | UserRole[], pathname: string): boolean {
  const roles = Array.isArray(roleOrRoles) ? roleOrRoles : [roleOrRoles];
  const matched = ROUTE_ROLE_MATRIX.find((entry) =>
    pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)
  );
  if (!matched) return true;
  return hasAnyRole(roles, matched.roles);
}
