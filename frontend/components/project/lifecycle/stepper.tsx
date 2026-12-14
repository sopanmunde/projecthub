"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Stepper } from "@/components/ui/stepper";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export const LIFECYCLE_STAGES = [
  { id: 0, label: "Setup", responsible: "Admin", description: "Institution setup, departments, and academic years" },
  { id: 1, label: "Group Formation", responsible: "Students / Coordinator", description: "Students form or join project groups" },
  { id: 2, label: "Proposal", responsible: "Group Leader / Mentor", description: "Project topic proposal submitted" },
  { id: 3, label: "HOD Approval", responsible: "HOD", description: "Department head reviews and approves proposal" },
  { id: 4, label: "Execution", responsible: "Students / Mentor", description: "Project work in progress under faculty guidance" },
  { id: 5, label: "Review Round", responsible: "HOD / Mentor / Panel", description: "Project review and evaluation" },
  { id: 6, label: "Marks Finalization", responsible: "Coordinator / HOD", description: "Marks compiled and locked" },
  { id: 7, label: "Publication", responsible: "Principal", description: "Final results published" },
] as const;

export type LifecycleStageId = (typeof LIFECYCLE_STAGES)[number]["id"];

export const STAGE_STATUS_LABELS: Record<string, string> = {
  "not-started": "Not Started",
  "in-progress": "In Progress",
  "pending-review": "Pending Review",
  approved: "Approved",
  "changes-requested": "Changes Requested",
  overdue: "Overdue",
  locked: "Locked",
  published: "Published",
  closed: "Closed",
};

const STAGE_BADGE_STYLES: Record<string, string> = {
  "not-started": "bg-muted text-muted-foreground",
  "in-progress": "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
  "pending-review": "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  "changes-requested": "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  overdue: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  locked: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
  published: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  closed: "bg-muted text-muted-foreground",
};

interface LifecycleStepperProps {
  currentStage: number;
  stageStatuses: Record<number, string>;
  className?: string;
}

export function ProjectLifecycleStepper({
  currentStage,
  stageStatuses,
  className,
}: LifecycleStepperProps) {
  const clampedStage = Math.max(0, Math.min(LIFECYCLE_STAGES.length - 1, currentStage));
  const progressValue = Math.round(((clampedStage + 1) / LIFECYCLE_STAGES.length) * 100);
  const currentMeta = LIFECYCLE_STAGES[clampedStage];
  const currentStatus = stageStatuses[currentMeta.id] ?? "in-progress";

  return (
    <Card className={cn("gap-4 py-4 shadow-xs", className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-5">
        <div className="space-y-0.5">
          <CardTitle className="text-sm font-semibold">Project Lifecycle</CardTitle>
          <p className="text-xs text-muted-foreground">
            Current: {currentMeta.label} ({currentMeta.responsible})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={cn("text-xs", STAGE_BADGE_STYLES[currentStatus])}>
            {STAGE_STATUS_LABELS[currentStatus] ?? currentStatus}
          </Badge>
          <Badge variant="secondary" className="font-mono text-xs tabular-nums">
            Stage {clampedStage + 1}/{LIFECYCLE_STAGES.length}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 px-5">
        <Progress value={progressValue} className="h-1.5" />

        <Stepper
          steps={LIFECYCLE_STAGES.map((s) => s.label)}
          value={clampedStage}
          className="gap-x-3 gap-y-2"
        />

        <TooltipProvider>
          <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
            {LIFECYCLE_STAGES.map((stage, idx) => {
              const status =
                stageStatuses[stage.id] ??
                (idx < clampedStage ? "approved" : idx === clampedStage ? "in-progress" : "not-started");
              return (
                <Tooltip key={stage.id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors duration-150 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
                        idx === clampedStage && "border-primary/40 bg-primary/5"
                      )}
                    >
                      <span className="truncate font-medium">{stage.label}</span>
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          idx < clampedStage
                            ? "bg-emerald-500"
                            : idx === clampedStage
                              ? "bg-primary"
                              : "bg-muted-foreground/30"
                        )}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="font-medium">{stage.label} · {stage.responsible}</p>
                    <p className="text-xs opacity-90">{stage.description}</p>
                    <p className="text-xs opacity-75">
                      Status: {STAGE_STATUS_LABELS[status] ?? status}
                    </p>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </TooltipProvider>
      </CardContent>
    </Card>
  );
}
