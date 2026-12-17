"use client";

import * as React from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  FolderKanban,
  GraduationCap,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { StudentAcademicProfileCard } from "@/components/dashboard/student-profile-card";
import {
  apiFetch,
  registrationApi,
  workspaceApi,
  type GroupDto,
  type NotificationDto,
  type ProjectDto,
  type StudentProfileDto,
  type WorkspaceOverviewDto,
} from "@/lib/backend-client";
import { getRoleHome, ROLE_LABELS, type UserRole } from "@/lib/rbac";

interface ProfileViewProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    roles: UserRole[];
    status: string;
    department?: string | null;
    groupName?: string | null;
  };
}

function getStageProgress(stage?: string, status?: string): number {
  const s = (status || "").toUpperCase();
  if (s === "PUBLISHED" || s === "LOCKED" || s === "APPROVED") return 100;
  if (s === "REJECTED") return 100;
  const st = (stage || "").toLowerCase();
  if (st.includes("hod")) return 82;
  if (st.includes("guide review")) return 68;
  if (st.includes("guide assigned")) return 52;
  if (st.includes("coordinator")) return 38;
  if (st.includes("submitted")) return 25;
  return 15;
}

export function AdmincnProfileView({ user }: ProfileViewProps) {
  const [overview, setOverview] = useState<WorkspaceOverviewDto | null>(null);
  const [groups, setGroups] = useState<GroupDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [studentProfile, setStudentProfile] = useState<StudentProfileDto | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [ov, grps, projs, notifs] = await Promise.all([
          workspaceApi.overview().catch(() => null),
          apiFetch<GroupDto[]>("/groups").catch(() => []),
          apiFetch<ProjectDto[]>("/projects").catch(() => []),
          workspaceApi.listNotifications().catch(() => []),
        ]);
        if (!active) return;
        setOverview(ov);
        setGroups(grps);
        setProjects(projs);
        setNotifications(notifs);
        if (user.role === "STUDENT") {
          const sp = await registrationApi.getProfile().catch(() => null);
          if (active) setStudentProfile(sp);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user.role]);

  const initials =
    user.name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "U";

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.domain ?? "").toLowerCase().includes(q) ||
        (p.group_name ?? "").toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  const timelineItems = useMemo(() => {
    const events: { id: string; title: string; detail: string; time: string; tone: "emerald" | "blue" | "amber" }[] = [];
    for (const g of groups) {
      for (const ev of g.workflow_events ?? []) {
        events.push({
          id: ev.id,
          title: ev.action.replaceAll("_", " "),
          detail: ev.comment || `${ev.stage} · ${g.name}`,
          time: new Date(ev.created_at).toLocaleString(),
          tone: ev.action.includes("APPROVED") ? "emerald" : "blue",
        });
      }
    }
    if (events.length === 0) {
      for (const n of notifications.slice(0, 5)) {
        events.push({
          id: n.id,
          title: n.title,
          detail: n.body,
          time: new Date(n.created_at).toLocaleString(),
          tone: "amber",
        });
      }
    }
    return events.slice(0, 5);
  }, [groups, notifications]);

  const connections = useMemo(() => {
    const list: { id: string; name: string; sub: string }[] = [];
    const seen = new Set<string>();
    for (const g of groups) {
      for (const m of g.members) {
        const key = m.user_id || m.email || m.id;
        if (!key || seen.has(key)) continue;
        seen.add(key);
        list.push({
          id: key,
          name: `${m.first_name} ${m.last_name}`.trim() || m.email || "Member",
          sub: m.department_name || m.roll_no || g.name,
        });
      }
    }
    return list.slice(0, 5);
  }, [groups]);

  return (
    <div className="space-y-6">
      {/* Top Profile Banner Card */}
      <Card className="overflow-hidden p-0">
        <div
          className="h-32 w-full border-b bg-muted/40"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <Avatar className="-mt-12 size-24 rounded-2xl border-4 border-card shadow-sm">
              <AvatarFallback className="rounded-2xl bg-primary/15 text-2xl font-bold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-1 pt-1">
              <h1 className="text-2xl font-semibold tracking-tight">{user.name}</h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-primary" />
                  {ROLE_LABELS[user.role]}
                </span>
                <span className="flex items-center gap-1.5">
                  <Building2 className="size-3.5" />
                  {user.department || "Prakalp Institution"}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="size-3.5" />
                  {user.status}
                </span>
              </div>
            </div>
          </div>

          <Button asChild size="sm" variant="outline" className="w-fit">
            <Link href={getRoleHome(user.role)}>
              <UserCheck className="mr-1.5 size-4 text-emerald-500" />
              Open {ROLE_LABELS[user.role]} Workspace
              <ArrowUpRight className="ml-1 size-3.5" />
            </Link>
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="teams">Groups &amp; Academic</TabsTrigger>
          <TabsTrigger value="projects">Projects ({projects.length})</TabsTrigger>
          <TabsTrigger value="rbac">Roles &amp; Access ({user.roles.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: About + Overview */}
            <div className="space-y-6 lg:col-span-4">
              <Card>
                <CardContent className="space-y-5 pt-6 text-sm">
                  <div className="space-y-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      About
                    </p>
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <UserCheck className="size-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Full Name:</span>
                        <span className="font-medium">{user.name}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="size-4 text-emerald-500" />
                        <span className="text-muted-foreground">Status:</span>
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[11px]">
                          {user.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="size-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Primary Role:</span>
                        <span className="font-medium">{ROLE_LABELS[user.role]}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Building2 className="size-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Department:</span>
                        <span className="font-medium">{user.department || "All Departments"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 border-t pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Contacts
                    </p>
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Mail className="size-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Email:</span>
                        <span className="truncate font-medium">{user.email}</span>
                      </div>
                      {studentProfile?.phone && (
                        <div className="flex items-center gap-2.5">
                          <Phone className="size-4 text-muted-foreground" />
                          <span className="text-muted-foreground">Contact:</span>
                          <span className="font-medium">{studentProfile.phone}</span>
                        </div>
                      )}
                      {studentProfile?.roll_number && (
                        <div className="flex items-center gap-2.5">
                          <GraduationCap className="size-4 text-muted-foreground" />
                          <span className="text-muted-foreground">Roll No:</span>
                          <span className="font-mono font-medium">{studentProfile.roll_number}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 border-t pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Assigned Roles
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {user.roles.map((r) => (
                        <Badge key={r} variant="secondary" className="text-xs">
                          {ROLE_LABELS[r]}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-3 pt-6 text-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Overview
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Users className="size-4" />
                      Accessible Groups
                    </span>
                    <span className="font-semibold tabular-nums">{groups.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <FolderKanban className="size-4" />
                      Accessible Projects
                    </span>
                    <span className="font-semibold tabular-nums">{projects.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <CheckCircle2 className="size-4 text-emerald-500" />
                      Unread Notifications
                    </span>
                    <span className="font-semibold tabular-nums">
                      {overview?.unread_notifications ?? notifications.filter((n) => n.status === "UNREAD").length}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Activity Timeline + Connections/Groups + Projects List */}
            <div className="space-y-6 lg:col-span-8">
              <Card>
                <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                  <SquircleIcon icon={Activity} tone="emerald" size="sm" />
                  <div>
                    <CardTitle className="text-base">Activity Timeline</CardTitle>
                    <CardDescription>Recent workflow transitions and notifications</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <p className="text-xs text-muted-foreground">Loading activity...</p>
                  ) : timelineItems.length === 0 ? (
                    <EmptyState
                      icon={Activity}
                      title="No recent activity"
                      description="Workflow updates and notifications will appear here."
                      compact
                    />
                  ) : (
                    <div className="relative space-y-5 pl-5 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-border">
                      {timelineItems.map((item) => (
                        <div key={item.id} className="relative">
                          <span className="absolute -left-[19px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-card" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium">{item.title}</p>
                            <span className="text-[11px] text-muted-foreground">{item.time}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Group Connections</CardTitle>
                    <CardDescription>Teammates across your active groups</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {connections.length === 0 ? (
                      <EmptyState icon={Users} title="No group members yet" compact />
                    ) : (
                      connections.map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar className="size-8">
                              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                                {c.name.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium">{c.name}</p>
                              <p className="truncate text-[11px] text-muted-foreground">{c.sub}</p>
                            </div>
                          </div>
                          <Badge variant="outline" className="text-[10px]">Member</Badge>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Groups &amp; Departments</CardTitle>
                    <CardDescription>Scoped groups in your workspace</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {groups.length === 0 ? (
                      <EmptyState icon={Building2} title="No groups in scope" compact />
                    ) : (
                      groups.slice(0, 5).map((g) => (
                        <div key={g.id} className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SquircleIcon icon={Users} tone="blue" size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium">{g.name}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {g.members.length} Members · {g.department_name || "Dept"}
                              </p>
                            </div>
                          </div>
                          <StatusBadge status={g.final_decision || g.status} />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                  <div>
                    <CardTitle className="text-base">Projects List</CardTitle>
                    <CardDescription>Proposals and workflow progress</CardDescription>
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                    <Input
                      className="h-8 pl-8 text-xs"
                      placeholder="Search project..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </CardHeader>
                <CardContent>
                  {filteredProjects.length === 0 ? (
                    <EmptyState icon={FolderKanban} title="No matching projects" compact />
                  ) : (
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Project</TableHead>
                            <TableHead>Group</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="w-40">Progress</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredProjects.slice(0, 6).map((p) => {
                            const pct = getStageProgress(undefined, p.status);
                            return (
                              <TableRow key={p.id}>
                                <TableCell>
                                  <div className="flex items-center gap-2.5">
                                    <SquircleIcon icon={FolderKanban} tone="violet" size="sm" />
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-xs max-w-[220px]">{p.title}</p>
                                      <p className="truncate text-[11px] text-muted-foreground">
                                        {p.domain || "General"}
                                      </p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="text-xs">{p.group_name ?? "—"}</TableCell>
                                <TableCell>
                                  <StatusBadge status={p.status} />
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Progress value={pct} className="h-1.5 flex-1" />
                                    <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                                      {pct}%
                                    </span>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="teams" className="space-y-6">
          {user.role === "STUDENT" && <StudentAcademicProfileCard />}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Scoped Project Groups</CardTitle>
              <CardDescription>All groups visible to your account</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {groups.length === 0 ? (
                <EmptyState icon={Users} title="No groups found" compact />
              ) : (
                groups.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-semibold">{g.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {g.registration_id ?? g.join_code} · {g.members.length} members · {g.department_name || "Dept"}
                      </p>
                    </div>
                    <StatusBadge status={g.final_decision || g.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="projects">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">All Accessible Projects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {projects.length === 0 ? (
                <EmptyState icon={FolderKanban} title="No projects yet" compact />
              ) : (
                projects.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-medium">{p.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.group_name ?? "Group"} · {p.domain || "General"}
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rbac">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Assigned Roles &amp; Workspaces</CardTitle>
              <CardDescription>Switch between any role assigned to your account</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {user.roles.map((r) => (
                <div key={r} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-2.5">
                    <SquircleIcon icon={ShieldCheck} tone="blue" size="sm" />
                    <div>
                      <p className="text-sm font-medium">{ROLE_LABELS[r]}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {r === user.role ? "Primary role" : "Secondary role"}
                      </p>
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href={getRoleHome(r)}>Open</Link>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
