"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileText,
  FolderKanban,
  Globe,
  Lock,
  MessageCircle,
  MoreVertical,
  Pencil,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { PdfPreviewDialog } from "@/components/dashboard/shared/pdf-preview-dialog";
import { SquircleIcon } from "@/components/dashboard/shared/icon-badge";
import { cn } from "@/lib/utils";

export interface AcademicProjectCardProps {
  id: string;
  title: string;
  subtitle: string;
  abstract: string;
  domain?: string | null;
  status: string;
  preferenceOrder?: number | null;
  visibility?: string | null;
  isSelected?: boolean;
  pdfFileName?: string | null;
  pdfFileSize?: number | null;
  guideComment?: string | null;
  hodComment?: string | null;
  startDateLabel?: string;
  deadlineLabel?: string;
  completedSteps?: number;
  totalSteps?: number;
  memberInitials?: string[];
  memberCount?: number;
  commentCount?: number;
  badgeText?: string;
  manageHref?: string;
  borderless?: boolean;
}

function formatBytesShort(bytes?: number | null): string {
  if (!bytes) return "No PDF";
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}

function getStageProgress(status: string, isSelected?: boolean): number {
  if (isSelected) return 100;
  const normalized = status.toUpperCase();
  if (normalized === "APPROVED") return 100;
  if (normalized === "UNDER_REVIEW" || normalized === "RECOMMENDED") return 75;
  if (normalized === "SUBMITTED") return 50;
  if (normalized === "CHANGES_REQUESTED") return 40;
  if (normalized === "REJECTED") return 100;
  return 25;
}

function getAccentStrip(status: string, isSelected?: boolean): string {
  if (isSelected) return "bg-emerald-500";
  const normalized = status.toUpperCase();
  if (normalized === "APPROVED") return "bg-emerald-500";
  if (normalized === "UNDER_REVIEW" || normalized === "RECOMMENDED") return "bg-sky-500";
  if (normalized === "SUBMITTED") return "bg-primary";
  if (normalized === "CHANGES_REQUESTED") return "bg-amber-500";
  if (normalized === "REJECTED") return "bg-rose-500";
  return "bg-muted-foreground/30";
}

export function AcademicProjectCard({
  id,
  title,
  subtitle,
  abstract,
  domain,
  status,
  preferenceOrder,
  visibility = "PRIVATE",
  isSelected = false,
  pdfFileName,
  pdfFileSize,
  guideComment,
  hodComment,
  startDateLabel,
  deadlineLabel,
  completedSteps,
  totalSteps,
  memberInitials = ["ST"],
  memberCount,
  commentCount,
  badgeText,
  manageHref = "/appform",
  borderless = false,
}: AcademicProjectCardProps) {
  const pct =
    completedSteps !== undefined && totalSteps && totalSteps > 0
      ? Math.round((completedSteps / totalSteps) * 100)
      : getStageProgress(status, isSelected);

  const stepsDone = completedSteps ?? Math.round((pct / 100) * 4);
  const stepsTotal = totalSteps ?? 4;
  const commentsTotal =
    commentCount ?? [guideComment, hodComment].filter(Boolean).length;
  const membersTotal = memberCount ?? memberInitials.length;
  const statusLabel = status.replaceAll("_", " ");
  const isPublic = visibility?.toUpperCase() === "PUBLIC";
  const pillLabel =
    badgeText ??
    (isSelected ? "Selected" : `Pref #${preferenceOrder ?? 1}`);

  return (
    <Card
      className={cn(
        "group relative flex h-full flex-col justify-between py-0",
        borderless
          ? "rounded-none border-0 bg-transparent shadow-none"
          : "overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/25 hover:shadow-md"
      )}
    >
      <CardContent
        className={cn(
          "flex h-full flex-col justify-between gap-4",
          borderless ? "p-0" : "p-5"
        )}
      >
        {/* Top Section */}
        <div className="space-y-4">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <SquircleIcon
                icon={isSelected ? CheckCircle2 : FolderKanban}
                tone={isSelected ? "emerald" : "blue"}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-snug text-foreground">
                  {title}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {subtitle}
                </p>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
                  aria-label="Project options"
                >
                  <MoreVertical className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={manageHref}>Open in Wizard</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/student?view=public-projects">
                    Browse Public Projects
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Highlight Metrics Sub-Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                {isPublic ? (
                  <Globe className="size-3 text-sky-500" />
                ) : (
                  <Lock className="size-3 text-amber-500" />
                )}
                <span>{visibility}</span>
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                {domain || (preferenceOrder ? `Preference #${preferenceOrder}` : "Capstone")}
              </p>
            </div>

            <div className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                {deadlineLabel || startDateLabel ? (
                  <CalendarClock className="size-3 text-primary" />
                ) : (
                  <FileText className="size-3 text-primary" />
                )}
                <span>
                  {deadlineLabel ? "Edit Window" : startDateLabel ? "Submitted" : "Proposal PDF"}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                {deadlineLabel ?? startDateLabel ?? formatBytesShort(pdfFileSize)}
              </p>
            </div>
          </div>

          {/* Abstract (shown on standalone cards, omitted on borderless dashboard view) */}
          {!borderless && (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {abstract}
            </p>
          )}

          {borderless && (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border/60 pt-3 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Preference Rank</span>
                  <span className="font-semibold text-foreground">
                    #{preferenceOrder ?? 1}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">PDF Status</span>
                  <span className="font-semibold text-foreground">
                    {pdfFileName ? "Verified PDF" : "Pending PDF"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Domain Track</span>
                  <span className="truncate font-semibold text-foreground">
                    {domain || "General"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Selection</span>
                  <span className="font-semibold text-foreground">
                    {isSelected ? "Primary Pick" : "Candidate"}
                  </span>
                </div>
              </div>

              {/* Proposal Verification Checklist */}
              <div className="space-y-2 border-t border-border/60 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Proposal Checklist
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: "Abstract & Domain", done: Boolean(abstract && domain) },
                    { label: "Proposal PDF", done: Boolean(pdfFileName) },
                    { label: "Guide Assigned", done: !subtitle.includes("Unassigned") },
                    { label: "HOD Approved", done: status.toUpperCase() === "APPROVED" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/25 px-2.5 py-1.5"
                    >
                      {item.done ? (
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Clock3 className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <span className="truncate text-[11px] font-medium text-foreground">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Button size="sm" variant="outline" className="h-7 gap-1.5 text-[11px]" asChild>
                  <Link href={manageHref}>
                    <Pencil className="size-3" />
                    Edit in Wizard
                  </Link>
                </Button>
                <Button size="sm" variant="outline" className="h-7 gap-1.5 text-[11px]" asChild>
                  <Link href="/dashboard/student?view=group">
                    <Users className="size-3" />
                    Team Details
                  </Link>
                </Button>
                <Button size="sm" variant="outline" className="h-7 gap-1.5 text-[11px]" asChild>
                  <Link href="/dashboard/student?view=feedback">
                    <MessageCircle className="size-3" />
                    Feedback
                  </Link>
                </Button>
              </div>
            </>
          )}

          {(guideComment || hodComment) && (
            <div className="space-y-1.5">
              {guideComment && (
                <p className="line-clamp-1 rounded-r-md border-l-2 border-primary/50 bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">Guide:</span>{" "}
                  {guideComment}
                </p>
              )}
              {hodComment && (
                <p className="line-clamp-1 rounded-r-md border-l-2 border-emerald-500/50 bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">HOD:</span>{" "}
                  {hodComment}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Progress & Footer Section */}
        <div className="space-y-3 border-t border-border/80 pt-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span
                className={cn(
                  "size-2 rounded-full",
                  getAccentStrip(status, isSelected)
                )}
              />
              {statusLabel}
            </span>
            <Badge
              variant={isSelected ? "default" : "secondary"}
              className={cn(
                "gap-1 text-[11px]",
                isSelected && "bg-emerald-600 text-white hover:bg-emerald-600"
              )}
            >
              {isSelected && <Sparkles className="size-3" />}
              {pillLabel}
            </Badge>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                Workflow: {stepsDone}/{stepsTotal}
              </span>
              <span className="font-mono font-medium text-foreground">
                {pct}% Completed
              </span>
            </div>
            <Progress value={pct} className="h-1.5" />
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {memberInitials.slice(0, 3).map((initials, idx) => (
                  <span
                    key={`${initials}-${idx}`}
                    className="inline-flex size-6 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-foreground ring-1 ring-border/50"
                  >
                    {initials}
                  </span>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">
                {membersTotal} member{membersTotal === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <MessageCircle className="size-3.5" />
                {commentsTotal}
              </span>
              <PdfPreviewDialog
                projectId={id}
                projectTitle={title}
                fileName={pdfFileName}
                fileSize={pdfFileSize}
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
