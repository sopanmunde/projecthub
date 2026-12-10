import { RoleDashboard } from "@/components/dashboard/role-dashboard";

export default function StudentDashboardPage() {
  return (
    <RoleDashboard
      expectedRole="STUDENT"
      title="Student Group Workspace"
      subtitle="Manage your project team, track proposal review status, and submit ideas via the application form."
    />
  );
}
