"use client";

import * as React from "react";
import { Check, ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Timeline,
  TimelineDate,
  TimelineHeader,
  TimelineIndicator,
  TimelineItem,
  TimelineSeparator,
  TimelineTitle,
} from "@/components/reui/timeline";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";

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
  const [selectedStage, setSelectedStage] = React.useState<number>(clampedStage);
  const progressValue = Math.round(((clampedStage + 1) / LIFECYCLE_STAGES.length) * 100);
  const currentMeta = LIFECYCLE_STAGES[clampedStage];
  const currentStatus = stageStatuses[currentMeta.id] ?? "in-progress";
  const inspectedMeta = LIFECYCLE_STAGES[selectedStage] ?? currentMeta;
  const inspectedStatus =
    stageStatuses[inspectedMeta.id] ??
    (selectedStage < clampedStage
      ? "approved"
      : selectedStage === clampedStage
        ? "in-progress"
        : "not-started");

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-base font-semibold tracking-tight">Project Lifecycle</h3>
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
      </div>

      <Card className="border-border py-0 shadow-xs">
        <CardContent className="space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              Click any stage below to inspect owner &amp; criteria
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold text-foreground">
                {progressValue}% Complete
              </span>
              <Progress value={progressValue} className="hidden h-1.5 w-24 sm:block" />
            </div>
          </div>

          {/* Interactive ReUI Horizontal Timeline on Desktop / Grid on Mobile */}
          <TooltipProvider>
            <Timeline
              value={clampedStage + 1}
              orientation="horizontal"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:flex lg:items-start lg:gap-0"
            >
              {LIFECYCLE_STAGES.map((stage, idx) => {
                const isCompleted = idx < clampedStage;
                const isCurrent = idx === clampedStage;
                const isSelected = idx === selectedStage;
                const status =
                  stageStatuses[stage.id] ??
                  (isCompleted ? "approved" : isCurrent ? "in-progress" : "not-started");

                return (
                  <TimelineItem
                    key={stage.id}
                    step={idx + 1}
                    className="group/item cursor-pointer lg:flex-1 lg:not-last:pe-2"
                    onClick={() => setSelectedStage(idx)}
                  >
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedStage(idx);
                            }
                          }}
                          className={cn(
                            "rounded-xl border p-2.5 transition-all duration-150 lg:rounded-lg lg:border-0 lg:p-1.5",
                            isSelected
                              ? "border-primary/50 bg-primary/[0.06]"
                              : "border-border/80 hover:border-primary/30 hover:bg-muted/40"
                          )}
                        >
                          <TimelineHeader className="lg:pr-1">
                            <TimelineSeparator className="hidden lg:block group-data-[completed]/item:bg-emerald-500/70" />
                            <TimelineIndicator
                              className={cn(
                                "hidden lg:flex size-6 items-center justify-center text-[10px] font-semibold transition-all group-hover/item:scale-110",
                                isCompleted &&
                                  "border-emerald-500 bg-emerald-500 text-white shadow-xs",
                                isCurrent &&
                                  "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20 shadow-sm",
                                !isCompleted &&
                                  !isCurrent &&
                                  "border-border bg-muted text-muted-foreground",
                                isSelected && !isCurrent && "ring-2 ring-primary/40"
                              )}
                            >
                              {isCompleted ? <Check className="size-3.5" /> : idx + 1}
                            </TimelineIndicator>
                            <TimelineDate className="mb-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              0{idx + 1} · {stage.responsible.split("/")[0].trim()}
                            </TimelineDate>
                            <TimelineTitle
                              className={cn(
                                "text-xs font-semibold leading-snug",
                                isSelected ? "text-primary" : "text-foreground"
                              )}
                            >
                              {stage.label}
                            </TimelineTitle>
                          </TimelineHeader>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="font-medium">{stage.label} · {stage.responsible}</p>
                        <p className="text-xs opacity-90">{stage.description}</p>
                        <p className="text-xs opacity-75">
                          Status: {STAGE_STATUS_LABELS[status] ?? status}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TimelineItem>
                );
              })}
            </Timeline>
          </TooltipProvider>

          {/* Interactive Stage Inspector Panel */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-muted/35 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <SquircleIcon icon={Layers} tone="blue" size="md" />
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    Stage 0{selectedStage + 1}: {inspectedMeta.label}
                  </p>
                  <Badge variant="outline" className={cn("text-[11px]", STAGE_BADGE_STYLES[inspectedStatus])}>
                    {STAGE_STATUS_LABELS[inspectedStatus] ?? inspectedStatus}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {inspectedMeta.description} · Owner:{" "}
                  <span className="font-medium text-foreground">{inspectedMeta.responsible}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Previous lifecycle stage"
                disabled={selectedStage === 0}
                onClick={() => setSelectedStage((s) => Math.max(0, s - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Next lifecycle stage"
                disabled={selectedStage === LIFECYCLE_STAGES.length - 1}
                onClick={() =>
                  setSelectedStage((s) => Math.min(LIFECYCLE_STAGES.length - 1, s + 1))
                }
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
