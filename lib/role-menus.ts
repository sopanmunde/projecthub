import type { UserRole } from "@/lib/rbac";

export interface RoleMenuItem {
  key: string;
  label: string;
  view: string;
}

export interface RoleMenuConfig {
  basePath: string;
  role: UserRole;
  roleTitle: string;
  subtitle: string;
  headerMode: "notifications" | "department" | "batch";
  items: RoleMenuItem[];
}

export const ROLE_MENU_CONFIGS: RoleMenuConfig[] = [
  {
    basePath: "/dashboard/principal",
    role: "PRINCIPAL",
    roleTitle: "Principal",
    subtitle: "Principal dashboard layout: college-wide status, then results to publish",
    headerMode: "notifications",
    items: [
      { key: "dashboard", label: "Dashboard", view: "dashboard" },
      { key: "departments", label: "Departments", view: "departments" },
      { key: "projects", label: "All projects", view: "projects" },
      { key: "analytics", label: "Analytics and reports", view: "analytics" },
      { key: "results", label: "Results to publish", view: "results" },
      { key: "announcements", label: "Announcements", view: "announcements" },
      { key: "audit", label: "Audit log", view: "audit" },
    ],
  },
  {
    basePath: "/dashboard/admin",
    role: "ADMIN",
    roleTitle: "Admin",
    subtitle: "College-wide project management and system administration",
    headerMode: "notifications",
    items: [
      { key: "dashboard", label: "Dashboard", view: "dashboard" },
      { key: "users", label: "Users and Roles", view: "users" },
      { key: "departments", label: "Departments", view: "departments" },
      { key: "academic-years", label: "Academic Years", view: "academic-years" },
      { key: "projects", label: "Projects", view: "projects" },
      { key: "approvals", label: "Approvals", view: "approvals" },
      { key: "bulk-import", label: "Bulk Import", view: "bulk-import" },
      { key: "rubrics", label: "Rubric Templates", view: "rubrics" },
      { key: "reports", label: "Reports and Analytics", view: "reports" },
      { key: "announcements", label: "Announcements", view: "announcements" },
      { key: "audit", label: "Audit Log", view: "audit" },
      { key: "settings", label: "Settings", view: "settings" },
    ],
  },
  {
    basePath: "/dashboard/hod",
    role: "HOD",
    roleTitle: "HOD",
    subtitle: "HOD dashboard layout: pending approvals come first",
    headerMode: "department",
    items: [
      { key: "dashboard", label: "Dashboard", view: "dashboard" },
      { key: "approvals", label: "Approvals", view: "approvals" },
      { key: "groups-projects", label: "Groups and projects", view: "groups-projects" },
      { key: "guide-allocation", label: "Guide allocation", view: "guide-allocation" },
      { key: "coordinators", label: "Coordinators", view: "coordinators" },
      { key: "reviews", label: "Reviews", view: "reviews" },
      { key: "marks", label: "Marks", view: "marks" },
      { key: "reports", label: "Reports", view: "reports" },
    ],
  },
  {
    basePath: "/dashboard/coordinator",
    role: "COORDINATOR",
    roleTitle: "Coordinator",
    subtitle: "Coordinator dashboard layout: daily tasks for groups, guides, reviews and marks",
    headerMode: "batch",
    items: [
      { key: "dashboard", label: "Dashboard", view: "dashboard" },
      { key: "groups", label: "Groups", view: "groups" },
      { key: "guide-allocation", label: "Guide allocation", view: "guide-allocation" },
      { key: "topics", label: "Topics and duplicates", view: "topics" },
      { key: "reviews", label: "Review schedule", view: "reviews" },
      { key: "marks", label: "Marks compilation", view: "marks" },
      { key: "announcements", label: "Announcements", view: "announcements" },
    ],
  },
  {
    basePath: "/dashboard/mentor",
    role: "FACULTY",
    roleTitle: "Faculty",
    subtitle: "Faculty dashboard layout: assigned groups and what needs review",
    headerMode: "notifications",
    items: [
      { key: "dashboard", label: "Dashboard", view: "dashboard" },
      { key: "groups", label: "My groups", view: "groups" },
      { key: "proposals", label: "Proposals", view: "proposals" },
      { key: "milestones", label: "Milestones", view: "milestones" },
      { key: "feedback", label: "Meetings and feedback", view: "feedback" },
      { key: "marks", label: "Reviews and marks", view: "marks" },
      { key: "announcements", label: "Announcements", view: "announcements" },
    ],
  },
  {
    basePath: "/dashboard/student",
    role: "STUDENT",
    roleTitle: "Student",
    subtitle: "Student dashboard layout: my project, my tasks and my feedback",
    headerMode: "notifications",
    items: [
      { key: "dashboard", label: "Dashboard", view: "dashboard" },
      { key: "group", label: "My group", view: "group" },
      { key: "proposal", label: "Topic proposal", view: "proposal" },
      { key: "milestones", label: "Tasks and milestones", view: "milestones" },
      { key: "uploads", label: "Uploads", view: "uploads" },
      { key: "feedback", label: "Feedback", view: "feedback" },
      { key: "reviews", label: "Reviews and marks", view: "reviews" },
    ],
  },
];

export function getMenuConfigForPath(pathname: string, fallbackRole?: UserRole): RoleMenuConfig {
  const match = ROLE_MENU_CONFIGS.find((cfg) => pathname === cfg.basePath || pathname.startsWith(`${cfg.basePath}/`));
  if (match) return match;
  if (fallbackRole) {
    const byRole = ROLE_MENU_CONFIGS.find((cfg) => cfg.role === fallbackRole);
    if (byRole) return byRole;
  }
  return ROLE_MENU_CONFIGS[0];
}
