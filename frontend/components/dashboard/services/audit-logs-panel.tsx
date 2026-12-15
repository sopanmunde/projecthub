"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, Code2, FileSpreadsheet, History, Scale, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { DataTable } from "@/components/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { SquircleIcon, type IconTone } from "@/components/dashboard/shared/icon-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import type { AuditLogDto } from "@/lib/backend-client";

function getAuditVisual(action: string): {
  tone: IconTone;
  badgeClass: string;
  icon: typeof History;
  category: string;
} {
  const up = action.toUpperCase();
  if (up.includes("DELETE") || up.includes("REJECT")) {
    return {
      tone: "rose",
      badgeClass: "bg-rose-500/15 text-rose-500 border-rose-500/20",
      icon: Trash2,
      category: "Security & Removal",
    };
  }
  if (up.includes("APPROVED") || up.includes("PUBLISH") || up.includes("CONFIRMED")) {
    return {
      tone: "emerald",
      badgeClass: "bg-emerald-500/15 text-emerald-500 border-emerald-500/20",
      icon: ShieldCheck,
      category: "Approvals",
    };
  }
  if (up.includes("RUBRIC") || up.includes("SETTING") || up.includes("DEADLINE")) {
    return {
      tone: "amber",
      badgeClass: "bg-amber-500/15 text-amber-500 border-amber-500/20",
      icon: Scale,
      category: "Rubrics & Config",
    };
  }
  if (up.includes("ERP") || up.includes("IMPORT") || up.includes("EXPORT")) {
    return {
      tone: "violet",
      badgeClass: "bg-violet-500/15 text-violet-500 border-violet-500/20",
      icon: FileSpreadsheet,
      category: "Data & ERP",
    };
  }
  return {
    tone: "blue",
    badgeClass: "bg-blue-500/15 text-blue-500 border-blue-500/20",
    icon: UserCheck,
    category: "Users & Workflow",
  };
}

export function AuditLogsPanel({ logs }: { logs: AuditLogDto[] }) {
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const filteredLogs = useMemo(() => {
    if (categoryFilter === "ALL") return logs;
    return logs.filter((l) => getAuditVisual(l.action).category === categoryFilter);
  }, [logs, categoryFilter]);

  const columns: ColumnDef<AuditLogDto>[] = [
    {
      accessorKey: "action",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Event & Action
          <ArrowUpDown className="ml-1.5 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => {
        const vis = getAuditVisual(row.original.action);
        return (
          <div className="flex items-center gap-3">
            <SquircleIcon icon={vis.icon} tone={vis.tone} size="sm" />
            <div className="space-y-0.5">
              <Badge variant="outline" className={`font-mono text-[11px] ${vis.badgeClass}`}>
                {row.original.action}
              </Badge>
              <div className="text-[11px] text-muted-foreground">
                {vis.category}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "target_type",
      header: "Target",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.target_type} ({row.original.target_id.slice(0, 8)})
        </span>
      ),
    },
    {
      accessorKey: "details",
      header: "Details",
      cell: ({ row }) => (
        <span className="block max-w-md truncate text-xs">
          {row.original.details ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Timestamp
          <ArrowUpDown className="ml-1.5 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {new Date(row.original.created_at).toLocaleString()}
        </span>
      ),
    },
    {
      id: "payload",
      header: () => <div className="text-right">Payload</div>,
      cell: ({ row }) => {
        const hasDiff = Boolean(row.original.old_value || row.original.new_value);
        if (!hasDiff) {
          return <div className="text-right text-xs text-muted-foreground">—</div>;
        }
        return (
          <div className="text-right">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setSelectedLog(row.original)}
            >
              <Code2 className="mr-1 size-3.5" />
              Diff
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <WireframeCard
        title="Audit log"
        subtitle="Latest role changes, approvals, marks locking, and publications"
        metric={filteredLogs.length}
      >
        <DataTable
          columns={columns}
          data={filteredLogs}
          enableGlobalSearch
          enableRowSelection
          enableColumnVisibility
          searchPlaceholder="Filter action, target, or details..."
          pageSize={10}
          toolbar={
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-9 w-44 text-xs">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Categories</SelectItem>
                <SelectItem value="Users & Workflow">Users & Workflow</SelectItem>
                <SelectItem value="Approvals">Approvals</SelectItem>
                <SelectItem value="Rubrics & Config">Rubrics & Config</SelectItem>
                <SelectItem value="Data & ERP">Data & ERP</SelectItem>
                <SelectItem value="Security & Removal">Security & Removal</SelectItem>
              </SelectContent>
            </Select>
          }
          emptyState={
            <EmptyState
              title="No audit log events found"
              description="Try clearing your filter or wait for new activity."
              icon={History}
              compact
            />
          }
        />
      </WireframeCard>

      <Dialog
        open={selectedLog !== null}
        onOpenChange={(open) => !open && setSelectedLog(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-mono text-base">
              {selectedLog?.action}
            </DialogTitle>
            <DialogDescription>
              {selectedLog?.target_type} ({selectedLog?.target_id}) ·{" "}
              {selectedLog
                ? new Date(selectedLog.created_at).toLocaleString()
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {selectedLog?.old_value && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Previous State
                </p>
                <CodeBlock
                  language="json"
                  code={JSON.stringify(selectedLog.old_value, null, 2)}
                  className="max-h-48 text-xs"
                />
              </div>
            )}
            {selectedLog?.new_value && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  New State
                </p>
                <CodeBlock
                  language="json"
                  code={JSON.stringify(selectedLog.new_value, null, 2)}
                  className="max-h-48 text-xs"
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
