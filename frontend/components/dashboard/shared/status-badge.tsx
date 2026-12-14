"use client";

import { Badge } from "@/components/ui/badge";

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className?: string }> = {
  DRAFT: { label: "Draft", variant: "secondary" },
  SUBMITTED: { label: "Submitted", variant: "outline" },
  UNDER_GUIDE_REVIEW: { label: "Guide Review", variant: "outline" },
  CHANGES_REQUESTED: { label: "Changes Requested", variant: "destructive" },
  HOD_REVIEW: { label: "HOD Review", variant: "outline" },
  APPROVED: { label: "Approved", variant: "default", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" },
  IN_PROGRESS: { label: "In Progress", variant: "outline" },
  REVIEW_SCHEDULED: { label: "Review Scheduled", variant: "outline" },
  EVALUATED: { label: "Evaluated", variant: "default", className: "bg-teal-500/15 text-teal-700 dark:text-teal-400 border-teal-500/30" },
  LOCKED: { label: "Locked", variant: "secondary", className: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30" },
  PUBLISHED: { label: "Published", variant: "default", className: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30" },
  CLOSED: { label: "Closed", variant: "secondary" },
  ACTIVE: { label: "Active", variant: "default", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" },
  PENDING: { label: "Pending", variant: "secondary", className: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30" },
  REJECTED: { label: "Rejected", variant: "destructive" },
  SUSPENDED: { label: "Suspended", variant: "destructive" },
  APPROVED_GROUP: { label: "Approved", variant: "default", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" },
  REJECTED_GROUP: { label: "Rejected", variant: "destructive" },
};

export function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? { label: status, variant: "secondary" };
  return (
    <Badge variant={config.variant} className={cn(config.className ?? "", "text-xs font-medium capitalize")}>
      {config.label}
    </Badge>
  );
}

import { cn } from "@/lib/utils";
