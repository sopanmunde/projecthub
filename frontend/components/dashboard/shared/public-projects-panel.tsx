"use client";

import * as React from "react";
import { Globe, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AcademicProjectCard } from "@/components/dashboard/shared/academic-project-card";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <AcademicProjectCard
              key={p.id}
              id={p.id}
              title={p.title}
              subtitle={`${p.group_name ?? "Group"}${p.department_name ? ` · ${p.department_name}` : ""}`}
              abstract={p.abstract}
              domain={p.domain}
              status={p.status}
              preferenceOrder={p.preference_order}
              visibility="PUBLIC"
              isSelected={p.is_selected}
              pdfFileName={p.pdf_file_name}
              pdfFileSize={p.pdf_file_size}
              badgeText="Public · Read-Only"
            />
          ))}
        </div>
      )}
    </div>
  );
}
