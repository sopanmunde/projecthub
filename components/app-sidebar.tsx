"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  Home,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";
import { NavUser } from "@/components/nav-user";
import { Badge } from "@/components/ui/badge";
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
import { getRoleHome, hasAnyRole, ROLE_LABELS, type UserRole } from "@/lib/rbac";

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const WORKSPACE_ITEMS: NavItem[] = [
  {
    title: "Admin Control",
    href: "/dashboard/admin",
    icon: ShieldAlert,
    roles: ["ADMIN"],
  },
  {
    title: "Principal Overview",
    href: "/dashboard/principal",
    icon: Building2,
    roles: ["ADMIN", "PRINCIPAL"],
  },
  {
    title: "HOD Console",
    href: "/dashboard/hod",
    icon: ShieldCheck,
    roles: ["ADMIN", "HOD"],
  },
  {
    title: "Coordinator Ops",
    href: "/dashboard/coordinator",
    icon: Workflow,
    roles: ["ADMIN", "HOD", "COORDINATOR"],
  },
  {
    title: "Mentor Reviews",
    href: "/dashboard/mentor",
    icon: ClipboardCheck,
    roles: ["ADMIN", "PRINCIPAL", "HOD", "COORDINATOR", "FACULTY"],
  },
  {
    title: "Student Workspace",
    href: "/dashboard/student",
    icon: GraduationCap,
    roles: ["ADMIN", "STUDENT"],
  },
  {
    title: "Idea & Group Form",
    href: "/appform",
    icon: FileSpreadsheet,
    roles: ["ADMIN", "STUDENT"],
  },
];

const GENERAL_ITEMS = [
  { title: "Account Settings", href: "/settings", icon: Settings },
  { title: "Public Landing", href: "/", icon: Home },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const roles = session?.user?.roles ?? (role ? [role] : []);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={getRoleHome(role)}>
                <div className="bg-primary text-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                  <ShieldCheck className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">ProjectHub</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {role ? ROLE_LABELS[role] : "Workspace"}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={pathname === getRoleHome(role) || pathname.startsWith(getRoleHome(role) + "/")} tooltip="My Dashboard">
                <Link href={getRoleHome(role)}>
                  <Home />
                  <span>My Dashboard</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            {role === "STUDENT" && (
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/appform" || pathname.startsWith("/appform/")} tooltip="Idea & Group Form">
                  <Link href="/appform">
                    <FileSpreadsheet />
                    <span>Idea & Group Form</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
          </SidebarMenu>
        </SidebarGroup>

        {session?.user?.groupName && (
          <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel>Active Group</SidebarGroupLabel>
            <div className="mx-2 rounded-lg border bg-card/70 px-3 py-2 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Users className="size-3.5 text-primary" />
                <span className="truncate">{session.user.groupName}</span>
              </div>
              <Badge variant="outline" className="mt-1.5 text-xs">
                Group Member
              </Badge>
            </div>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupLabel>Preferences</SidebarGroupLabel>
          <SidebarMenu>
            {GENERAL_ITEMS.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === item.href}
                  tooltip={item.title}
                >
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={session?.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
