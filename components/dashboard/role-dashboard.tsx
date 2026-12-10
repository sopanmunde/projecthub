"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, Loader2, RefreshCw } from "lucide-react";
import { AdminUsersPanel } from "@/components/dashboard/admin-users-panel";
import { CampaignOverview } from "@/components/dashboard/campaign-overview";
import { GroupsPanel } from "@/components/dashboard/groups-panel";
import { ProjectsTable } from "@/components/dashboard/projects-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  apiFetch,
  type AuditLogDto,
  type DashboardSummaryDto,
  type UserDto,
} from "@/lib/backend-client";
import type { UserRole } from "@/lib/rbac";

interface RoleDashboardProps {
  expectedRole: UserRole;
  title: string;
  subtitle: string;
}

export function RoleDashboard({ expectedRole, title, subtitle }: RoleDashboardProps) {
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [users, setUsers] = useState<UserDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const summaryData = await apiFetch<DashboardSummaryDto>("/dashboard/summary");
      setSummary(summaryData);

      if (["ADMIN","PRINCIPAL","HOD"].includes(String(summaryData.role))) {
        const [usersData, logsData] = await Promise.all([
          apiFetch<UserDto[]>("/admin/users?limit=200"),
          apiFetch<AuditLogDto[]>("/admin/audit-logs?limit=50"),
        ]);
        setUsers(usersData);
        setAuditLogs(logsData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspace data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" />
        <AlertTitle>Backend connection issue</AlertTitle>
        <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <span>
            {error ?? "Could not fetch dashboard summary."} Make sure FastAPI is running on port
            8000 and PostgreSQL is started.
          </span>
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="mr-1.5 size-3.5" />
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const showGovernanceTab = ["ADMIN","PRINCIPAL","HOD"].includes(String(expectedRole));
  const defaultTab = expectedRole === "ADMIN" ? "users" : "proposals";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          {(summary.role === "STUDENT" || summary.role === "ADMIN") && (
            <Button size="sm" asChild>
              <Link href="/appform">
                Open Idea Submission Form
                <ArrowUpRight className="ml-1.5 size-4" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      <CampaignOverview summary={summary} />

      <Tabs defaultValue={defaultTab} className="space-y-4">
        <TabsList>
          {showGovernanceTab && (
            <TabsTrigger value="users">
              Users & RBAC ({users.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="proposals">
            Proposals ({summary.recent_projects.length})
          </TabsTrigger>
          <TabsTrigger value="groups">
            Groups ({summary.groups.length})
          </TabsTrigger>
        </TabsList>

        {showGovernanceTab && (
          <TabsContent value="users">
            <AdminUsersPanel
              users={users}
              auditLogs={auditLogs}
              canMutate={summary.role === "ADMIN"}
              onRefresh={loadData}
            />
          </TabsContent>
        )}

        <TabsContent value="proposals">
          <ProjectsTable
            projects={summary.recent_projects}
            role={summary.role as UserRole}
            onRefresh={loadData}
          />
        </TabsContent>

        <TabsContent value="groups">
          <GroupsPanel
            groups={summary.groups}
            mentors={summary.mentors}
            role={summary.role as UserRole}
            onRefresh={loadData}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
