import {
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  FolderKanban,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { AdmincnOverviewProps } from "@/components/dashboard/shared/admincn-overview-grid";
import type {
  AnalyticsDto,
  GroupDto,
  ProjectDto,
  ProjectMarksDto,
  ReviewDto,
  WorkspaceOverviewDto,
} from "@/lib/backend-client";

export function buildAdmincnOverviewProps(params: {
  roleLabel: string;
  overview: WorkspaceOverviewDto;
  groups?: GroupDto[];
  projects?: ProjectDto[];
  marks?: ProjectMarksDto[];
  reviews?: ReviewDto[];
  analytics?: AnalyticsDto | null;
}): AdmincnOverviewProps {
  const { overview, groups = [], projects = [], marks = [], reviews = [], analytics } = params;

  const totalGroups = groups.length;
  const approvedGroups = groups.filter((g) => g.final_decision === "Approved" || g.status === "APPROVED").length;
  const pendingGroups = Math.max(totalGroups - approvedGroups, 0);
  const totalProjects = projects.length || overview.total_projects;
  const approvedProjects = projects.filter((p) => p.status === "APPROVED" || p.status === "LOCKED" || p.status === "PUBLISHED").length;
  const approvalPct = totalProjects > 0 ? Math.round((approvedProjects / totalProjects) * 100) : 0;

  const stageCounts = [
    { label: "Draft", value: projects.filter((p) => p.status === "DRAFT").length },
    { label: "Submitted", value: projects.filter((p) => p.status === "SUBMITTED").length },
    { label: "Guide", value: projects.filter((p) => p.status === "UNDER_GUIDE_REVIEW").length },
    { label: "HOD", value: projects.filter((p) => p.status === "HOD_REVIEW").length },
    { label: "Approved", value: projects.filter((p) => p.status === "APPROVED").length },
    { label: "Locked", value: projects.filter((p) => p.status === "LOCKED").length },
    { label: "Published", value: projects.filter((p) => p.status === "PUBLISHED").length },
  ];

  const publicCount = projects.filter((p) => p.visibility === "PUBLIC").length;
  const privateCount = Math.max(totalProjects - publicCount, 0);

  const stackedData = (groups.length > 0 ? groups.slice(0, 5) : [{ name: "G1", projects: [], members: [] }]).map((g, i) => ({
    label: `G${i + 1}`,
    top: Math.max((g.projects?.length ?? 1), 1),
    bottom: Math.max((g.members?.length ?? 1), 1),
  }));

  const blueData = stageCounts.slice(0, 6).map((s) => ({
    label: s.label,
    value: Math.max(s.value, 1),
  }));

  const trendData = stageCounts.map((s) => ({
    label: s.label,
    value: s.value,
  }));

  return {
    card1Title: `${totalGroups} Groups`,
    card1Subtitle: "Members & Proposals",
    card1Delta: `${approvedGroups} approved`,
    card1Data: stackedData,

    card2Title: "Proposals",
    card2Subtitle: "By stage",
    card2Value: totalProjects,
    card2Delta: `${approvalPct}% approved`,
    card2Data: blueData,

    card3Title: "Workflow",
    card3Subtitle: "Stage progression",
    card3Value: `${approvalPct}%`,
    card3Delta: `${approvedProjects}/${totalProjects || 0}`,
    card3Data: trendData,

    card4Title: "Completion",
    card4Subtitle: "Cycle progress",
    card4CenterValue: `${approvalPct}%`,
    card4CenterLabel: "Approved",
    card4BottomValue: `${approvedGroups}/${totalGroups || 0}`,
    card4Delta: "Groups",
    card4Percent: approvalPct,

    card5Icon: CheckCircle2,
    card5Title: "Approved",
    card5Subtitle: "Verified records",
    card5Value: approvedProjects,
    card5Delta: `${approvalPct}% rate`,

    card6Icon: Clock,
    card6Title: "Pending",
    card6Subtitle: "Awaiting action",
    card6Value: pendingGroups + overview.topics_to_approve_count,
    card6Delta: `${reviews.length} reviews`,
    card6Positive: pendingGroups === 0,

    mainChartTitle: "Project Stage Distribution",
    mainChartSubtitle: "Live breakdown across workflow stages",
    mainChartData: stageCounts,

    reportTitle: "Cycle Summary",
    reportSubtitle: `${totalGroups} groups · ${marks.length} evaluations`,
    reportLeftIcon: Users,
    reportLeftLabel: "Pending Groups",
    reportLeftValue: pendingGroups,
    reportRightIcon: GraduationCap,
    reportRightLabel: "Approved",
    reportRightValue: approvedGroups,
    performanceLabel: "Approval Completion",
    performanceValue: approvalPct,

    detailIcon: FolderKanban,
    detailTitle: "Visibility & Analytics",
    detailValue: `${totalProjects} Proposals`,
    detailDelta: analytics ? `${analytics.average_marks} avg` : `${publicCount} public`,
    detailRows: [
      { label: "Public Proposals", value: publicCount, delta: "Read-only" },
      { label: "Private Proposals", value: privateCount, delta: "Restricted" },
    ],
    detailTrendData: trendData,
  };
}

export { BookOpenCheck, ClipboardCheck, FileText, ShieldCheck };
