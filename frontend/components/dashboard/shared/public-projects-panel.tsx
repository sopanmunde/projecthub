"use client";

import * as React from "react";
import { Globe, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { listDepartments, registrationApi, type DepartmentDto, type ProjectDto } from "@/lib/backend-client";

export function PublicProjectsPanel() {
  const [projects, setProjects] = React.useState<ProjectDto[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentDto[]>([]);
  const [q, setQ] = React.useState("");
  const [deptId, setDeptId] = React.useState<string>("all");
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [projs, depts] = await Promise.all([
        registrationApi.listPublicProjects({
          q: q.trim() || undefined,
          department_id: deptId !== "all" ? deptId : undefined,
        }),
        listDepartments().catch(() => [] as DepartmentDto[]),
      ]);
      setProjects(projs);
      setDepartments(depts);
    } finally {
      setLoading(false);
    }
  }, [q, deptId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search public titles, abstracts, or domains..."
              className="pl-8 text-sm"
            />
          </div>
          <Select value={deptId} onValueChange={setDeptId}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="All Departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Badge variant="secondary" className="text-xs">
          {projects.length} public proposal{projects.length === 1 ? "" : "s"}
        </Badge>
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground">Loading public proposals...</p>
      ) : projects.length === 0 ? (
        <EmptyState
          title="No public proposals found"
          description="Proposals marked as Public by groups will appear here for read-only reference."
          icon={Globe}
          compact
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {projects.map((p) => (
            <Card key={p.id} className="shadow-xs">
              <CardContent className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold leading-snug">{p.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.group_name ?? "Group"} {p.department_name ? `· ${p.department_name}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <p className="line-clamp-3 text-xs text-muted-foreground">{p.abstract}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-[11px]">
                      {p.domain || "General"}
                    </Badge>
                    <Badge variant="secondary" className="text-[11px]">
                      Public · Read-Only
                    </Badge>
                  </div>
                  <PdfPreviewDialog
                    projectId={p.id}
                    projectTitle={p.title}
                    fileName={p.pdf_file_name}
                    fileSize={p.pdf_file_size}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
