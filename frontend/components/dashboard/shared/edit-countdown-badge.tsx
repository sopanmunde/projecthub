"use client";

import * as React from "react";
import { Clock, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface EditCountdownBadgeProps {
  editDeadline?: string | null;
  status?: string;
}

export function EditCountdownBadge({ editDeadline, status }: EditCountdownBadgeProps) {
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (!editDeadline) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [editDeadline]);

  if (!editDeadline) {
    return (
      <Badge variant="secondary" className="gap-1 text-xs">
        <Clock className="size-3" />
        {status === "DRAFT" ? "Draft (Editable)" : "No edit window"}
      </Badge>
    );
  }

  const target = new Date(editDeadline).getTime();
  const diffMs = target - now;

  if (Number.isNaN(target) || diffMs <= 0) {
    return (
      <Badge variant="outline" className="gap-1 border-destructive/40 bg-destructive/10 text-xs text-destructive">
        <Lock className="size-3" />
        Editing Locked
      </Badge>
    );
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  return (
    <Badge variant="outline" className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
      <Clock className="size-3" />
      {hours}h {mins}m remaining
    </Badge>
  );
}
