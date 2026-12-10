import { RoleDashboard } from "@/components/dashboard/role-dashboard";

export default function MentorDashboardPage() {
  return (
    <RoleDashboard
      expectedRole="FACULTY"
      title="Faculty / Mentor Workspace"
      subtitle="Review proposals from your assigned student groups, evaluate AI originality reports, and record feedback."
    />
  );
}
