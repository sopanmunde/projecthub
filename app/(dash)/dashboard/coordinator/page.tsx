import { RoleDashboard } from "@/components/dashboard/role-dashboard";

export default function CoordinatorDashboardPage() {
  return (
    <RoleDashboard
      expectedRole="COORDINATOR"
      title="Coordinator Operations"
      subtitle="Manage groups, guide allocation workflows, reviews, and marks compilation for your department."
    />
  );
}
