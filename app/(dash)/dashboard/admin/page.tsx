import { RoleDashboard } from "@/components/dashboard/role-dashboard";

export default function AdminDashboardPage() {
  return (
    <RoleDashboard
      expectedRole="ADMIN"
      title="Admin RBAC & Operations Console"
      subtitle="Approve Principal and Faculty requests, assign mentors, and govern all institution groups and proposals."
    />
  );
}
