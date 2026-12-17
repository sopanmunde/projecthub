"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmationDialog } from "@/components/dashboard/shared/confirmation-dialog";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { DashboardStatCard } from "@/components/dashboard/shared/stat-card";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import { WireframeCard } from "@/components/dashboard/shared/wireframe-card";
import {
  apiFetch,
  type GroupDto,
  type ProjectDto,
  type UserDto,
} from "@/lib/backend-client";
import { hasAnyRole, type UserRole } from "@/lib/rbac";

interface GovernanceWorkflowProps {
  groups: GroupDto[];
  projects: ProjectDto[];
  mentors: UserDto[];
  roles: UserRole[];
  onRefresh: () => void | Promise<void>;
}

interface ReviewDialogState {
  project: ProjectDto;
  status: string;
  label: string;
}

const PROJECT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_GUIDE_REVIEW: "Guide Review",
  CHANGES_REQUESTED: "Changes Requested",
  HOD_REVIEW: "HOD Review",
  APPROVED: "Approved",
  LOCKED: "Locked",
  PUBLISHED: "Published",
};

function pendingGuides(group: GroupDto) {
  return (group.guide_allocations ?? []).filter(
    (allocation) => !allocation.approved_by_hod
  );
}

function approvedPrimaryGuide(group: GroupDto) {
  return (group.guide_allocations ?? []).find(
    (allocation) => allocation.is_primary && allocation.approved_by_hod
  );
}

export function GovernanceWorkflow({
  groups,
  projects,
  mentors,
  roles,
  onRefresh,
}: GovernanceWorkflowProps) {
  const isHod = hasAnyRole(roles, ["HOD"]);
  const isCoordinator = hasAnyRole(roles, ["COORDINATOR"]);
  const isPrincipal = hasAnyRole(roles, ["PRINCIPAL"]);
  const isAdmin = hasAnyRole(roles, ["ADMIN"]);
  const canObserve = isAdmin && !isHod && !isCoordinator && !isPrincipal;

  const [busyId, setBusyId] = useState<string | null>(null);
  const [guideSelections, setGuideSelections] = useState<Record<string, string>>(
    {}
  );
  const [reviewDialog, setReviewDialog] = useState<ReviewDialogState | null>(
    null
  );
  const [lockTarget, setLockTarget] = useState<ProjectDto | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");

  const draftGroups = useMemo(
    () => groups.filter((group) => group.status === "DRAFT"),
    [groups]
  );
  const guideApprovals = useMemo(
    () =>
      groups.flatMap((group) =>
        pendingGuides(group).map((allocation) => ({ group, allocation }))
      ),
    [groups]
  );
  const missingGuides = useMemo(
    () =>
      groups.filter(
        (group) => group.status === "APPROVED" && !approvedPrimaryGuide(group)
      ),
    [groups]
  );
  const hodReviewProjects = useMemo(
    () => projects.filter((project) => project.status === "HOD_REVIEW"),
    [projects]
  );
  const readyToLockProjects = useMemo(
    () => projects.filter((project) => project.status === "APPROVED"),
    [projects]
  );
  const publishProjects = useMemo(
    () => projects.filter((project) => project.status === "LOCKED"),
    [projects]
  );

  async function runAction(
    id: string,
    action: () => Promise<void>,
    success: string
  ) {
    setBusyId(id);
    try {
      await action();
      toast.success(success);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  function decideGroup(groupId: string, action: "approve" | "reject") {
    return runAction(
      `group-${groupId}`,
      async () => {
        await apiFetch(`/groups/${groupId}/${action}`, { method: "POST" });
      },
      action === "approve" ? "Group approved." : "Group rejected."
    );
  }

  function approveGuide(groupId: string, allocationId: string) {
    return runAction(
      `guide-${allocationId}`,
      async () => {
        await apiFetch(`/groups/${groupId}/guide/${allocationId}/approve`, {
          method: "POST",
        });
      },
      "Guide allocation approved."
    );
  }

  function assignGuide(groupId: string) {
    const mentorValue = guideSelections[groupId];
    if (!mentorValue) {
      toast.error("Select a faculty guide first.");
      return;
    }
    return runAction(
      `assign-${groupId}`,
      async () => {
        await apiFetch(`/groups/${groupId}/guide`, {
          method: "POST",
          body: JSON.stringify({ faculty_id: mentorValue, is_primary: true }),
        });
      },
      "Guide assigned and sent to HOD for approval."
    );
  }

  function lockProject(projectId: string) {
    return runAction(
      `lock-${projectId}`,
      async () => {
        await apiFetch(`/projects/${projectId}/lock`, { method: "POST" });
      },
      "Project locked and ready for principal publication."
    );
  }

  async function submitReview() {
    if (!reviewDialog) return;
    const { project, status, label } = reviewDialog;
    setBusyId(`review-${project.id}`);
    try {
      await apiFetch(`/projects/${project.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          status,
          review_notes: reviewNotes || undefined,
        }),
      });
      toast.success(`Project moved to ${label}.`);
      setReviewDialog(null);
      setReviewNotes("");
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save review."
      );
    } finally {
      setBusyId(null);
    }
  }

  function openReview(project: ProjectDto, status: string) {
    setReviewDialog({
      project,
      status,
      label: PROJECT_STATUS_LABELS[status] ?? status,
    });
    setReviewNotes("");
  }

  const noQueues = !isHod && !isCoordinator && !isPrincipal && !isAdmin;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <ShieldCheck className="size-4 text-primary" />
            Governance Workflow
          </h3>
          <p className="text-xs text-muted-foreground">
            Department-scoped action queues for group approval, guide allocation,
            proposal review, locking, and publication.
          </p>
        </div>
        <Card className="shadow-xs">
          <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardStatCard
            title="Groups awaiting approval"
            value={draftGroups.length}
            icon={Users}
          />
          <DashboardStatCard
            title="Guides awaiting HOD"
            value={guideApprovals.length}
            icon={UserCheck}
          />
          <DashboardStatCard
            title="Projects in HOD review"
            value={hodReviewProjects.length}
            icon={ClipboardCheck}
          />
          <DashboardStatCard
            title="Locked awaiting publish"
            value={publishProjects.length}
            icon={Send}
          />
        </CardContent>
        </Card>
      </div>

      {noQueues && (
        <EmptyState
          title="No governance queues available"
          description="No governance queues are assigned to your current roles."
          icon={ShieldCheck}
        />
      )}

      {(isHod || canObserve) && (
        <WireframeCard
          title="Group approvals"
          subtitle="Draft groups in your department awaiting an HOD decision."
          metric={draftGroups.length}
        >
          {draftGroups.length === 0 ? (
            <EmptyState
              title="No draft groups awaiting approval"
              icon={Users}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {draftGroups.map((group, idx) => (
                <React.Fragment key={group.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle>
                        <span>{group.name}</span>
                        <StatusBadge status={group.status} />
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {group.members.length} member(s) · Join code{" "}
                        {group.join_code}
                      </ItemDescription>
                    </ItemContent>
                    {isHod && (
                      <ItemActions>
                        <ButtonGroup>
                          <Button
                            size="sm"
                            disabled={busyId === `group-${group.id}`}
                            onClick={() => void decideGroup(group.id, "approve")}
                          >
                            {busyId === `group-${group.id}` ? (
                              <Spinner className="mr-1 size-3.5" />
                            ) : (
                              <CheckCircle2 className="mr-1 size-3.5" />
                            )}
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === `group-${group.id}`}
                            onClick={() => void decideGroup(group.id, "reject")}
                          >
                            <XCircle className="mr-1 size-3.5" />
                            Reject
                          </Button>
                        </ButtonGroup>
                      </ItemActions>
                    )}
                  </Item>
                  {idx < draftGroups.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>
      )}

      {(isHod || canObserve) && (
        <WireframeCard
          title="Guide allocation approvals"
          subtitle="Coordinator-assigned guides waiting for HOD sign-off."
          metric={guideApprovals.length}
        >
          {guideApprovals.length === 0 ? (
            <EmptyState
              title="No guide allocations awaiting approval"
              icon={UserCheck}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {guideApprovals.map(({ group, allocation }, idx) => (
                <React.Fragment key={allocation.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle>
                        <span>{group.name}</span>
                        <StatusBadge status="PENDING" />
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        Guide: {allocation.faculty_name ?? allocation.faculty_id}{" "}
                        · {allocation.is_primary ? "Primary" : "Co-guide"}
                      </ItemDescription>
                    </ItemContent>
                    {isHod && (
                      <ItemActions>
                        <Button
                          size="sm"
                          disabled={busyId === `guide-${allocation.id}`}
                          onClick={() =>
                            void approveGuide(group.id, allocation.id)
                          }
                        >
                          {busyId === `guide-${allocation.id}` ? (
                            <Spinner className="mr-1 size-3.5" />
                          ) : (
                            <UserCheck className="mr-1 size-3.5" />
                          )}
                          Approve guide
                        </Button>
                      </ItemActions>
                    )}
                  </Item>
                  {idx < guideApprovals.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>
      )}

      {(isCoordinator || canObserve) && (
        <WireframeCard
          title="Guide assignment"
          subtitle="Approved groups without a confirmed primary faculty guide."
          metric={missingGuides.length}
        >
          {missingGuides.length === 0 ? (
            <EmptyState
              title="Every approved group has a confirmed primary guide"
              icon={UserCheck}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {missingGuides.map((group, idx) => {
                const pending = pendingGuides(group);
                return (
                  <React.Fragment key={group.id}>
                    <Item size="sm">
                      <ItemContent>
                        <ItemTitle>
                          <span>{group.name}</span>
                          <Badge variant="outline" className="text-xs">
                            {pending.length > 0 ? "PENDING" : "UNASSIGNED"}
                          </Badge>
                        </ItemTitle>
                        <ItemDescription className="text-xs">
                          {pending.length > 0
                            ? `Pending HOD approval: ${pending
                                .map(
                                  (allocation) =>
                                    allocation.faculty_name ??
                                    allocation.faculty_id
                                )
                                .join(", ")}`
                            : `${group.members.length} member(s) · No guide assigned`}
                        </ItemDescription>
                      </ItemContent>
                      {isCoordinator && (
                        <ItemActions className="flex-wrap">
                          <Autocomplete
                            size="sm"
                            className="h-8 w-48 text-xs"
                            placeholder="Select faculty..."
                            searchPlaceholder="Search mentor..."
                            value={guideSelections[group.id] ?? ""}
                            onValueChange={(value) =>
                              setGuideSelections((previous) => ({
                                ...previous,
                                [group.id]: value,
                              }))
                            }
                            options={mentors.map((m) => ({
                              value: m.id,
                              label: m.full_name,
                            }))}
                          />
                          <Button
                            size="sm"
                            disabled={busyId === `assign-${group.id}`}
                            onClick={() => void assignGuide(group.id)}
                          >
                            {busyId === `assign-${group.id}` ? (
                              <Spinner className="mr-1 size-3.5" />
                            ) : (
                              <UserCheck className="mr-1 size-3.5" />
                            )}
                            Assign
                          </Button>
                        </ItemActions>
                      )}
                    </Item>
                    {idx < missingGuides.length - 1 && <ItemSeparator />}
                  </React.Fragment>
                );
              })}
            </ItemGroup>
          )}
        </WireframeCard>
      )}

      {(isHod || isPrincipal || canObserve) && (
        <WireframeCard
          title="HOD proposal review"
          subtitle="Faculty-approved proposals waiting for departmental review."
          metric={hodReviewProjects.length}
        >
          {hodReviewProjects.length === 0 ? (
            <EmptyState
              title="No proposals waiting for HOD review"
              icon={ClipboardCheck}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {hodReviewProjects.map((project, idx) => (
                <React.Fragment key={project.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle>
                        <span>{project.title}</span>
                        <StatusBadge status={project.status} />
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {project.group_name ?? "Unknown group"} ·{" "}
                        {project.domain ?? "No domain"}
                      </ItemDescription>
                    </ItemContent>
                    {isHod && (
                      <ItemActions>
                        <ButtonGroup>
                          <Button
                            size="sm"
                            onClick={() => openReview(project, "APPROVED")}
                          >
                            <CheckCircle2 className="mr-1 size-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              openReview(project, "CHANGES_REQUESTED")
                            }
                          >
                            <XCircle className="mr-1 size-3.5" />
                            Request changes
                          </Button>
                        </ButtonGroup>
                      </ItemActions>
                    )}
                  </Item>
                  {idx < hodReviewProjects.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>
      )}

      {(isHod || canObserve) && (
        <WireframeCard
          title="Ready to lock"
          subtitle="HOD-approved proposals that must be locked before principal publication."
          metric={readyToLockProjects.length}
        >
          {readyToLockProjects.length === 0 ? (
            <EmptyState
              title="No approved proposals waiting to be locked"
              icon={Lock}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {readyToLockProjects.map((project, idx) => (
                <React.Fragment key={project.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle>
                        <span>{project.title}</span>
                        <StatusBadge status={project.status} />
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {project.group_name ?? "Unknown group"} ·{" "}
                        {project.domain ?? "No domain"}
                      </ItemDescription>
                    </ItemContent>
                    {isHod && (
                      <ItemActions>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === `lock-${project.id}`}
                          onClick={() => setLockTarget(project)}
                        >
                          {busyId === `lock-${project.id}` ? (
                            <Spinner className="mr-1 size-3.5" />
                          ) : (
                            <Lock className="mr-1 size-3.5" />
                          )}
                          Lock proposal
                        </Button>
                      </ItemActions>
                    )}
                  </Item>
                  {idx < readyToLockProjects.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>
      )}

      {(isPrincipal || canObserve) && (
        <WireframeCard
          title="Publication queue"
          subtitle="Locked proposals awaiting principal publication."
          metric={publishProjects.length}
        >
          {publishProjects.length === 0 ? (
            <EmptyState
              title="No locked proposals awaiting publication"
              icon={Send}
              compact
            />
          ) : (
            <ItemGroup className="rounded-lg border">
              {publishProjects.map((project, idx) => (
                <React.Fragment key={project.id}>
                  <Item size="sm">
                    <ItemContent>
                      <ItemTitle>
                        <span>{project.title}</span>
                        <StatusBadge status={project.status} />
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {project.group_name ?? "Unknown group"} ·{" "}
                        {project.domain ?? "No domain"}
                      </ItemDescription>
                    </ItemContent>
                    {isPrincipal && (
                      <ItemActions>
                        <Button
                          size="sm"
                          onClick={() => openReview(project, "PUBLISHED")}
                        >
                          <Send className="mr-1 size-3.5" />
                          Publish
                        </Button>
                      </ItemActions>
                    )}
                  </Item>
                  {idx < publishProjects.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          )}
        </WireframeCard>
      )}

      <Dialog
        open={Boolean(reviewDialog)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewDialog(null);
            setReviewNotes("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{reviewDialog?.label}</DialogTitle>
            <DialogDescription>
              {reviewDialog?.project.title}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="workflow-review-notes">
              Review notes (optional)
            </FieldLabel>
            <Textarea
              id="workflow-review-notes"
              rows={4}
              placeholder="Add feedback for the student group or an approval note..."
              value={reviewNotes}
              onChange={(event) => setReviewNotes(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setReviewDialog(null);
                setReviewNotes("");
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={Boolean(busyId && busyId.startsWith("review-"))}
              onClick={() => void submitReview()}
            >
              {busyId && busyId.startsWith("review-") ? (
                <Spinner className="mr-1.5 size-4" />
              ) : (
                <CheckCircle2 className="mr-1.5 size-4" />
              )}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(lockTarget)}
        onOpenChange={(open) => !open && setLockTarget(null)}
        title="Lock Approved Proposal?"
        description={`Locking "${lockTarget?.title}" sends it to the Principal publication queue.`}
        confirmLabel="Lock Proposal"
        loading={Boolean(busyId && busyId.startsWith("lock-"))}
        onConfirm={async () => {
          if (lockTarget) {
            await lockProject(lockTarget.id);
          }
        }}
      />
    </div>
  );
}
