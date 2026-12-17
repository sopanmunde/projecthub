"use client";

import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import {
  Activity,
  Bell,
  CheckCheck,
  FileSpreadsheet,
  Layers,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  SunMoon,
  User,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { ThemeCustomizerPopover } from "@/components/theme-customizer";
import {
  workspaceApi,
  type NotificationDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { hasAnyRole, type UserRole } from "@/lib/rbac";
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

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "U";

  return (
    <>
      <header className="sticky top-3 z-20 mx-4 mt-3 flex h-13 shrink-0 items-center rounded-xl border bg-card/95 shadow-xs backdrop-blur-md md:mx-6">
        <div className="flex w-full items-center gap-2 px-3 sm:px-4">
          <SidebarTrigger className="-ml-0.5" />
          <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />

          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline text-xs">Type to search...</span>
            <KbdGroup className="hidden sm:inline-flex">
              <Kbd>⌘K</Kbd>
            </KbdGroup>
          </button>

          <div className="ml-auto flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-foreground"
              onClick={() => router.refresh()}
              aria-label="Refresh workspace"
            >
              <Activity className="size-4" />
            </Button>

            <Popover open={notifOpen} onOpenChange={setNotifOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative size-8 text-muted-foreground hover:text-foreground"
                  aria-label="Notifications"
                >
                  <Bell className="size-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-destructive" />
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

            <ThemeCustomizerPopover />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="relative ml-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="User menu"
                >
                  <Avatar className="size-8 border">
                    <AvatarFallback className="text-xs font-medium">{initials}</AvatarFallback>
                  </Avatar>
                  <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-background bg-emerald-500" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium leading-none">{displayName}</p>
                      <Badge variant="secondary" className="text-[10px]">{menuCfg.roleTitle}</Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{session?.user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <User className="mr-2 size-4" />
                    My Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="mr-2 size-4" />
                    Account Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void signOut({ callbackUrl: "/sign-in" })}>
                  <LogOut className="mr-2 size-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
            <CommandItem onSelect={() => navigateTo("/profile")}>
              <User className="size-4" />
              <span>My Profile</span>
            </CommandItem>
            <CommandItem onSelect={() => navigateTo("/settings")}>
              <Settings className="size-4" />
              <span>Account Settings</span>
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
