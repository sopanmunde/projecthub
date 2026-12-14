/** Semantic CSS custom property palette for project status charts. */
export const STATUS_CHART_COLORS: Record<string, string> = {
  DRAFT: "var(--tone-slate)",
  SUBMITTED: "var(--tone-blue)",
  UNDER_GUIDE_REVIEW: "var(--tone-amber)",
  CHANGES_REQUESTED: "var(--tone-orange)",
  HOD_REVIEW: "var(--tone-violet)",
  APPROVED: "var(--tone-emerald)",
  IN_PROGRESS: "var(--tone-cyan)",
  REVIEW_SCHEDULED: "var(--tone-indigo)",
  EVALUATED: "var(--tone-teal)",
  LOCKED: "var(--tone-orange)",
  PUBLISHED: "var(--tone-green)",
  CLOSED: "var(--tone-neutral)",
};

export function getStatusChartColor(status: string): string {
  return STATUS_CHART_COLORS[status] ?? "var(--tone-slate)";
}
