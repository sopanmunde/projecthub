"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, Code2, History } from "lucide-react";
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
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import type { AuditLogDto } from "@/lib/backend-client";

export function AuditLogsPanel({ logs }: { logs: AuditLogDto[] }) {
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);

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
          Action
          <ArrowUpDown className="ml-1.5 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono text-xs">
          {row.original.action}
        </Badge>
      ),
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
        metric={logs.length}
      >
        <DataTable
          columns={columns}
          data={logs}
          enableGlobalSearch
          searchPlaceholder="Filter action, target, or details..."
          pageSize={10}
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
