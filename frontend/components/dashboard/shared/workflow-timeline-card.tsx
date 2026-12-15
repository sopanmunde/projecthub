"use client";

import * as React from "react";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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

export function WorkflowTimelineCard({ group }: { group: GroupDto }) {
  const completedCount = computeStageIndex(group);
  const pct = Math.round((completedCount / STAGES.length) * 100);

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Approval Workflow Timeline</CardTitle>
            <CardDescription className="text-xs">
              Stage: {group.workflow_stage ?? "Draft"} · Final Decision: {group.final_decision ?? "Pending"}
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-xs">
            {completedCount} / {STAGES.length} steps
          </Badge>
        </div>
        <Progress value={pct} className="mt-2 h-2" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {STAGES.map((stage, idx) => {
            const done = idx + 1 < completedCount || (idx + 1 === completedCount && group.final_decision === "Approved");
            const current = idx + 1 === completedCount && !done;
            return (
              <div
                key={stage}
                className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                  done
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : current
                      ? "border-primary/40 bg-primary/5"
                      : "bg-muted/20 text-muted-foreground"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                ) : current ? (
                  <Clock className="mt-0.5 size-3.5 shrink-0 text-primary" />
                ) : (
                  <Circle className="mt-0.5 size-3.5 shrink-0 opacity-40" />
                )}
                <span className="font-medium leading-tight">{stage}</span>
              </div>
            );
          })}
        </div>

        {group.workflow_events && group.workflow_events.length > 0 && (
          <div className="space-y-1.5 border-t pt-3">
            <p className="text-xs font-medium text-muted-foreground">Recent Activity</p>
            <div className="space-y-1.5">
              {group.workflow_events.slice(-5).reverse().map((ev) => (
                <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-1.5 text-xs">
                  <div>
                    <span className="font-medium">{ev.stage}</span>
                    <span className="mx-1.5 text-muted-foreground">•</span>
                    <span className="text-muted-foreground">{ev.comment || ev.action}</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
