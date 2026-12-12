"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { AdminUsersPanel } from "@/components/dashboard/admin-users-panel";
import { CampaignOverview } from "@/components/dashboard/campaign-overview";
import { GovernanceWorkflow } from "@/components/dashboard/governance-workflow";
import { GroupsPanel } from "@/components/dashboard/groups-panel";
import { ProjectsTable } from "@/components/dashboard/projects-table";
import { ErrorState, LoadingState } from "@/components/dashboard/shared/error-state";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  apiFetch,
  type AuditLogDto,
  type DashboardSummaryDto,
  type ProjectDto,
  type UserDto,
} from "@/lib/backend-client";
import { hasAnyRole, type UserRole } from "@/lib/rbac";

interface RoleDashboardProps {
  expectedRole: UserRole;
  title: string;
  subtitle: string;
}

export function RoleDashboard({
  expectedRole,
  title,
  subtitle,
}: RoleDashboardProps) {
  const { data: session } = useSession();
  const roles = session?.user?.roles?.length
    ? session.user.roles
    : [expectedRole];
  const canReadUsers = hasAnyRole(roles, [
    "ADMIN",
    "PRINCIPAL",
    "HOD",
    "COORDINATOR",
  ]);
  const canReadAudit = hasAnyRole(roles, ["ADMIN", "PRINCIPAL"]);

  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [users, setUsers] = useState<UserDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canGovern = canReadUsers;
  const loadData = useCallback(async () => {
    setError(null);
    try {
      const summaryData = await apiFetch<DashboardSummaryDto>(
        "/dashboard/summary"
      );
      setSummary(summaryData);

      if (canGovern) {
        const projectsData = await apiFetch<ProjectDto[]>("/projects?limit=200");
        setProjects(projectsData);
      }

      if (canReadUsers) {
        const usersData = await apiFetch<UserDto[]>("/admin/users?limit=200");
        setUsers(usersData);
      }
      if (canReadAudit) {
        const logsData = await apiFetch<AuditLogDto[]>(
          "/admin/audit-logs?limit=50"
        );
        setAuditLogs(logsData);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load workspace data."
      );
    } finally {
      setLoading(false);
    }
  }, [canGovern, canReadUsers, canReadAudit]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return <LoadingState label="Loading workspace..." />;
  }

  if (error || !summary) {
    return (
      <ErrorState
        title="Backend connection issue"
        description={`${error ?? "Could not fetch dashboard summary."} Make sure FastAPI is running on port 8000 and PostgreSQL is started.`}
        onRetry={() => void loadData()}
      />
    );
  }

  const showGovernanceTab = canReadUsers;
  const defaultTab = hasAnyRole(roles, ["ADMIN"])
    ? "users"
    : canGovern
      ? "workflow"
      : "proposals";
  const canSubmitIdea = hasAnyRole(roles, ["STUDENT", "ADMIN"]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <ButtonGroup>
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          {canSubmitIdea && (
            <Button size="sm" asChild>
              <Link href="/appform">
                Open Idea Submission Form
                <ArrowUpRight className="ml-1.5 size-4" />
              </Link>
            </Button>
          )}
        </ButtonGroup>
      </div>

      <CampaignOverview summary={summary} />

      <Tabs defaultValue={defaultTab} className="space-y-4">
        <TabsList>
          {showGovernanceTab && (
            <TabsTrigger value="users">
              Users &amp; RBAC ({users.length})
            </TabsTrigger>
          )}
          {showGovernanceTab && (
            <TabsTrigger value="workflow">Governance Workflow</TabsTrigger>
          )}
          <TabsTrigger value="proposals">
            Proposals ({summary.recent_projects.length})
          </TabsTrigger>
          <TabsTrigger value="groups">
            Groups ({summary.groups.length})
          </TabsTrigger>
        </TabsList>

        {showGovernanceTab && (
          <TabsContent value="workflow">
            <GovernanceWorkflow
              groups={summary.groups}
              projects={projects}
              mentors={summary.mentors}
              roles={roles}
              onRefresh={loadData}
            />
          </TabsContent>
        )}
        {showGovernanceTab && (
          <TabsContent value="users">
            <AdminUsersPanel
              users={users}
              auditLogs={auditLogs}
              canMutate={hasAnyRole(roles, ["ADMIN"])}
              onRefresh={loadData}
            />
          </TabsContent>
        )}

        <TabsContent value="proposals">
          <ProjectsTable
            projects={summary.recent_projects}
            roles={roles}
            onRefresh={loadData}
          />
        </TabsContent>

        <TabsContent value="groups">
          <GroupsPanel
            groups={summary.groups}
            mentors={summary.mentors}
            roles={roles}
            onRefresh={loadData}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
