"use client";

import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import {
  Bell,
  Building2,
  CheckCheck,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  SunMoon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { ModeToggle } from "@/components/mode-toggle";
import {
  workspaceApi,
  type NotificationDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getRoleHome, hasAnyRole, type UserRole } from "@/lib/rbac";
import { getMenuConfigForPath } from "@/lib/role-menus";
import { cn } from "@/lib/utils";

const PORTAL_TARGETS: { label: string; href: string; roles: UserRole[] }[] = [
  { label: "Admin Control", href: "/dashboard/admin", roles: ["ADMIN"] },
  { label: "Principal Overview", href: "/dashboard/principal", roles: ["ADMIN", "PRINCIPAL"] },
  { label: "HOD Console", href: "/dashboard/hod", roles: ["ADMIN", "HOD"] },
  { label: "Coordinator Ops", href: "/dashboard/coordinator", roles: ["ADMIN", "HOD", "COORDINATOR"] },
  { label: "Faculty Workspace", href: "/dashboard/mentor", roles: ["ADMIN", "PRINCIPAL", "HOD", "COORDINATOR", "FACULTY"] },
  { label: "Student Workspace", href: "/dashboard/student", roles: ["ADMIN", "STUDENT"] },
];

export function DashboardHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { setTheme, theme } = useTheme();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const roles = session?.user?.roles ?? (role ? [role] : []);
  const menuCfg = getMenuConfigForPath(pathname, role);

  const [overview, setOverview] = useState<WorkspaceOverviewDto | null>(null);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const loadHeaderData = useCallback(async () => {
    if (!session?.user) return;
    try {
      const [ov, notifs] = await Promise.all([
        workspaceApi.overview(),
        workspaceApi.listNotifications(),
      ]);
      setOverview(ov);
      setNotifications(notifs);
    } catch {
      // Non-fatal while backend is warming up
    }
  }, [session?.user]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadHeaderData();
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadHeaderData, pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const unreadCount = notifications.filter((n) => n.status === "UNREAD").length;
  const displayName = overview?.full_name ?? session?.user?.name ?? "User";
  const switchablePortals = PORTAL_TARGETS.filter((p) => hasAnyRole(roles, p.roles));

  async function handleMarkRead(id: string) {
    try {
      await workspaceApi.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, status: "READ" } : n))
      );
    } catch {}
  }

  async function handleMarkAllRead() {
    try {
      await workspaceApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, status: "READ" })));
    } catch {}
  }

  function navigateTo(href: string) {
    setCmdOpen(false);
    router.push(href);
  }

  return (
    <>
      <header className="sticky top-0 z-20 flex h-(--header-height) shrink-0 items-center gap-2 border-b bg-background/90 backdrop-blur-md">
        <div className="flex w-full items-center gap-3 px-4 lg:px-6">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mx-0.5 data-[orientation=vertical]:h-4" />

          <Link
            href={getRoleHome(role)}
            className="flex items-center gap-2 font-semibold tracking-tight text-foreground hover:opacity-85"
          >
            <GraduationCap className="size-4 text-primary" />
            <span className="text-sm sm:text-base">College Project System</span>
          </Link>

          <Badge variant="outline" className="hidden md:inline-flex items-center gap-1 text-xs">
            <ShieldCheck className="size-3 text-primary" />
            {menuCfg.roleTitle}
          </Badge>

          <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="hidden h-8 gap-2 px-2.5 text-xs text-muted-foreground lg:inline-flex"
              onClick={() => setCmdOpen(true)}
            >
              <Search className="size-3.5" />
              <span>Quick jump...</span>
              <KbdGroup>
                <Kbd>Ctrl</Kbd>
                <Kbd>K</Kbd>
              </KbdGroup>
            </Button>

            <span className="hidden sm:inline-block max-w-[160px] truncate text-sm font-medium text-foreground">
              {displayName}
            </span>

            {menuCfg.headerMode === "department" && (
              <Badge variant="secondary" className="hidden md:inline-flex items-center gap-1 text-xs">
                <Building2 className="size-3 text-primary" />
                {overview?.department_name ?? session?.user?.department ?? "Department"}
              </Badge>
            )}

            {menuCfg.headerMode === "batch" && (
              <Badge variant="secondary" className="hidden md:inline-flex items-center gap-1 text-xs">
                <Layers className="size-3 text-primary" />
                {overview?.batch_name ?? "Active Batch"}
              </Badge>
            )}

            <Popover open={notifOpen} onOpenChange={setNotifOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="relative h-8 gap-1.5 px-2.5">
                  <Bell className="size-3.5" />
                  <span className="hidden md:inline text-xs">Notifications</span>
                  {unreadCount > 0 && (
                    <Badge className="h-5 min-w-5 px-1.5 text-xs leading-none tabular-nums">
                      {unreadCount}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between border-b px-3 py-2.5">
                  <span className="text-xs font-semibold">Notifications</span>
                  {unreadCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs text-primary"
                      onClick={handleMarkAllRead}
                    >
                      <CheckCheck className="mr-1 size-3" />
                      Mark all read
                    </Button>
                  )}
                </div>
                <ScrollArea className="max-h-72">
                  {notifications.length === 0 ? (
                    <div className="p-3">
                      <EmptyState title="No notifications yet." icon={Bell} compact />
                    </div>
                  ) : (
                    <ItemGroup>
                      {notifications.map((n, idx) => (
                        <React.Fragment key={n.id}>
                          <Item
                            size="sm"
                            className={cn(
                              "cursor-pointer rounded-none transition-colors hover:bg-muted/50",
                              n.status === "UNREAD" && "bg-primary/[0.06]"
                            )}
                            onClick={() => handleMarkRead(n.id)}
                          >
                            <ItemContent>
                              <ItemTitle className="w-full justify-between text-xs">
                                <span className="truncate">{n.title}</span>
                                {n.status === "UNREAD" && (
                                  <span className="size-2 shrink-0 rounded-full bg-primary" />
                                )}
                              </ItemTitle>
                              <ItemDescription className="text-xs">{n.body}</ItemDescription>
                            </ItemContent>
                          </Item>
                          {idx < notifications.length - 1 && <ItemSeparator />}
                        </React.Fragment>
                      ))}
                    </ItemGroup>
                  )}
                </ScrollArea>
              </PopoverContent>
            </Popover>

            <ModeToggle />

            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive"
              onClick={() => signOut({ callbackUrl: "/sign-in" })}
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      <CommandDialog
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        title="Workspace Navigation"
        description="Jump to views, portals, and settings"
      >
        <CommandInput placeholder="Type a view, portal, or action..." />
        <CommandList>
          <CommandEmpty>No matching views found.</CommandEmpty>
          <CommandGroup heading={`${menuCfg.roleTitle} Views`}>
            {menuCfg.items.map((item) => {
              const href =
                item.view === "dashboard"
                  ? menuCfg.basePath
                  : `${menuCfg.basePath}?view=${item.view}`;
              return (
                <CommandItem key={item.key} onSelect={() => navigateTo(href)}>
                  <Layers className="size-4" />
                  <span>{item.label}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
          {switchablePortals.length > 1 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Switch Portal">
                {switchablePortals.map((portal) => (
                  <CommandItem key={portal.href} onSelect={() => navigateTo(portal.href)}>
                    <ShieldCheck className="size-4" />
                    <span>{portal.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
          <CommandSeparator />
          <CommandGroup heading="Quick Actions">
            {hasAnyRole(roles, ["STUDENT", "ADMIN"]) && (
              <CommandItem onSelect={() => navigateTo("/appform")}>
                <FileSpreadsheet className="size-4" />
                <span>Open Idea Submission Form</span>
              </CommandItem>
            )}
            <CommandItem onSelect={() => navigateTo("/settings")}>
              <Settings className="size-4" />
              <span>Account &amp; RBAC Settings</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setTheme(theme === "dark" ? "light" : "dark");
                setCmdOpen(false);
              }}
            >
              <SunMoon className="size-4" />
              <span>Toggle {theme === "dark" ? "Light" : "Dark"} Mode</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
