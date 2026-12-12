"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  BarChart3,
  BookOpenCheck,
  Building2,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  MessageSquare,
  Scale,
  Settings,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import { getRoleHome, hasAnyRole, type UserRole } from "@/lib/rbac";
import { getMenuConfigForPath } from "@/lib/role-menus";
import { cn } from "@/lib/utils";

const VIEW_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  departments: Building2,
  projects: FolderKanban,
  "groups-projects": FolderKanban,
  analytics: BarChart3,
  reports: BarChart3,
  results: CheckSquare,
  announcements: Megaphone,
  audit: History,
  users: Users,
  "academic-years": CalendarClock,
  "bulk-import": Upload,
  rubrics: Scale,
  approvals: CheckSquare,
  "guide-allocation": UserCheck,
  coordinators: ShieldCheck,
  reviews: CalendarClock,
  marks: BookOpenCheck,
  groups: Users,
  group: Users,
  topics: ListChecks,
  proposals: ListChecks,
  proposal: ListChecks,
  milestones: ClipboardCheck,
  feedback: MessageSquare,
  uploads: Upload,
  settings: Settings,
};

const PORTAL_LINKS: { label: string; href: string; roles: UserRole[] }[] = [
  { label: "Admin", href: "/dashboard/admin", roles: ["ADMIN"] },
  { label: "Principal", href: "/dashboard/principal", roles: ["ADMIN", "PRINCIPAL"] },
  { label: "HOD", href: "/dashboard/hod", roles: ["ADMIN", "HOD"] },
  { label: "Coordinator", href: "/dashboard/coordinator", roles: ["ADMIN", "HOD", "COORDINATOR"] },
  { label: "Faculty", href: "/dashboard/mentor", roles: ["ADMIN", "PRINCIPAL", "HOD", "COORDINATOR", "FACULTY"] },
  { label: "Student", href: "/dashboard/student", roles: ["ADMIN", "STUDENT"] },
];

function DashboardSidebarInner({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "dashboard";
  const { data: session } = useSession();

  const role = session?.user?.role;
  const roles = session?.user?.roles ?? (role ? [role] : []);
  const menuCfg = getMenuConfigForPath(pathname, role);

  const switchablePortals = PORTAL_LINKS.filter((item) => hasAnyRole(roles, item.roles));
  const showPortalSwitcher = switchablePortals.length > 1;

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={getRoleHome(role)}>
                <div className="bg-primary text-primary-foreground flex aspect-square size-8 items-center justify-center rounded-xl">
                  <GraduationCap className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">College Project System</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {menuCfg.roleTitle} Workspace
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider">
            Menu
          </SidebarGroupLabel>
          <SidebarMenu>
            {menuCfg.items.map((item) => {
              const Icon = VIEW_ICONS[item.view] ?? FileSpreadsheet;
              const isOnBase = pathname === menuCfg.basePath;
              const isActive =
                isOnBase &&
                (item.view === "dashboard"
                  ? !searchParams.get("view") || activeView === "dashboard"
                  : activeView === item.view);
              const href =
                item.view === "dashboard"
                  ? menuCfg.basePath
                  : `${menuCfg.basePath}?view=${item.view}`;
              return (
                <SidebarMenuItem key={item.key}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive}
                    tooltip={item.label}
                    className={
                      isActive
                        ? "bg-primary/10 text-primary font-medium hover:bg-primary/15 hover:text-primary"
                        : ""
                    }
                  >
                    <Link href={href}>
                      <Icon className={cn(isActive ? "text-primary" : "text-muted-foreground")} />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>

        {showPortalSwitcher && (
          <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel>Switch Portal</SidebarGroupLabel>
            <SidebarMenu>
              {switchablePortals.map((portal) => (
                <SidebarMenuItem key={portal.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === portal.href}
                    tooltip={portal.label}
                  >
                    <Link href={portal.href}>
                      <ShieldCheck className="size-4" />
                      <span>{portal.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupLabel>Account</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={pathname === "/settings"} tooltip="Settings">
                <Link href="/settings">
                  <Settings />
                  <span>Settings</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={session?.user} />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="text-destructive hover:text-destructive cursor-pointer"
              tooltip="Logout"
              onClick={() => signOut({ callbackUrl: "/sign-in" })}
            >
              <LogOut className="size-4" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

export function DashboardSidebar(props: React.ComponentProps<typeof Sidebar>) {
  return (
    <React.Suspense
      fallback={
        <div className="hidden w-64 shrink-0 items-center justify-center border-r bg-sidebar md:flex">
          <Spinner className="size-5 text-muted-foreground" />
        </div>
      }
    >
      <DashboardSidebarInner {...props} />
    </React.Suspense>
  );
}
