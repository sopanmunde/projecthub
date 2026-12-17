"use client";

import * as React from "react";
import { Check, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineHeader,
  TimelineIndicator,
  TimelineItem,
  TimelineSeparator,
  TimelineTitle,
} from "@/components/reui/timeline";
import { cn } from "@/lib/utils";
import type { GroupDto } from "@/lib/backend-client";

const STAGES = [
  "Group Registration",
  "Student Submission",
  "Coordinator Verification",
  "Proposal Selection",
  "Guide Assignment",
  "Faculty Review",
  "HOD Final Approval",
];

function computeStageIndex(group: GroupDto): number {
  if (group.final_decision === "Approved" || group.workflow_stage === "Completed") return 7;
  const sel = group.projects.find((p) => p.is_selected || p.id === group.selected_proposal_id);
  if (sel?.guide_decision === "RECOMMENDED" || group.workflow_stage === "HOD Review") return 6;
  if (group.guide_allocations && group.guide_allocations.length > 0) return 5;
  if (group.selected_proposal_id || group.projects.some((p) => p.is_selected)) return 4;
  if (group.workflow_stage === "Coordinator Review") return 3;
  if (group.submitted_at || group.status === "SUBMITTED") return 2;
  return 1;
}

export function WorkflowTimelineCard({
  group,
  className,
}: {
  group: GroupDto;
  className?: string;
}) {
  const completedCount = computeStageIndex(group);
  const pct = Math.round((completedCount / STAGES.length) * 100);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold tracking-tight">Approval Workflow Timeline</h3>
          <p className="text-xs text-muted-foreground">
            Stage: {group.workflow_stage ?? "Draft"} · Final Decision: {group.final_decision ?? "Pending"}
          </p>
        </div>
        <Badge variant="outline" className="text-xs">
          {completedCount} / {STAGES.length} steps
        </Badge>
      </div>

      <Card className="flex-1 shadow-xs">
        <CardContent className="space-y-4 pt-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Approval Progress</span>
              <span className="font-mono font-medium text-foreground">{pct}%</span>
            </div>
            <Progress value={pct} className="h-1.5" />
          </div>

          {/* ReUI Alternating Zigzag Milestone Timeline (@reui/c-timeline-5) */}
          <Timeline value={completedCount} className="mx-auto w-full max-w-md py-1">
            {STAGES.map((stage, idx) => {
              const stepNum = idx + 1;
              const done =
                stepNum < completedCount ||
                (stepNum === completedCount && group.final_decision === "Approved");
              const current = stepNum === completedCount && !done;

              return (
                <TimelineItem
                  key={stage}
                  step={stepNum}
                  className={cn(
                    "pb-4 last:pb-0 w-[calc(50%-1.5rem)] odd:ms-auto even:me-auto even:text-right even:group-data-[orientation=vertical]/timeline:ms-0 even:group-data-[orientation=vertical]/timeline:me-8",
                    "even:group-data-[orientation=vertical]/timeline:**:data-[slot=timeline-indicator]:-right-6 even:group-data-[orientation=vertical]/timeline:**:data-[slot=timeline-indicator]:left-auto",
                    "even:group-data-[orientation=vertical]/timeline:**:data-[slot=timeline-indicator]:translate-x-1/2 even:group-data-[orientation=vertical]/timeline:**:data-[slot=timeline-separator]:-right-6",
                    "even:group-data-[orientation=vertical]/timeline:**:data-[slot=timeline-separator]:left-auto even:group-data-[orientation=vertical]/timeline:**:data-[slot=timeline-separator]:translate-x-1/2"
                  )}
                >
                  <TimelineHeader>
                    <TimelineSeparator />
                    <TimelineDate className="mb-0.5 text-[10px]">
                      Step 0{stepNum} · {done ? "Completed" : current ? "In Progress" : "Upcoming"}
                    </TimelineDate>
                    <TimelineTitle
                      className={cn(
                        "text-xs",
                        done
                          ? "text-emerald-600 dark:text-emerald-400"
                          : current
                            ? "text-primary"
                            : "text-muted-foreground"
                      )}
                    >
                      {stage}
                    </TimelineTitle>
                    <TimelineIndicator
                      className={cn(
                        "flex size-5 items-center justify-center",
                        done && "border-emerald-500 bg-emerald-500 text-white",
                        current && "border-primary bg-primary text-primary-foreground ring-4 ring-primary/15"
                      )}
                    >
                      {done ? (
                        <Check className="size-3" />
                      ) : current ? (
                        <Clock className="size-3" />
                      ) : null}
                    </TimelineIndicator>
                  </TimelineHeader>
                </TimelineItem>
              );
            })}
          </Timeline>

          {group.workflow_events && group.workflow_events.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Activity
              </p>
              <Timeline defaultValue={group.workflow_events.length}>
                {group.workflow_events
                  .slice(-3)
                  .reverse()
                  .map((ev, i) => (
                    <TimelineItem key={ev.id} step={i + 1} className="pb-2.5 last:pb-0">
                      <TimelineHeader>
                        <TimelineSeparator />
                        <TimelineDate className="mb-0 text-[10px]">
                          {new Date(ev.created_at).toLocaleDateString()}
                        </TimelineDate>
                        <TimelineTitle className="text-xs font-medium">
                          {ev.stage}
                        </TimelineTitle>
                        <TimelineIndicator className="border-primary/60 bg-primary/20" />
                      </TimelineHeader>
                      <TimelineContent className="line-clamp-1 text-[11px]">
                        {ev.comment || ev.action}
                      </TimelineContent>
                    </TimelineItem>
                  ))}
              </Timeline>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
