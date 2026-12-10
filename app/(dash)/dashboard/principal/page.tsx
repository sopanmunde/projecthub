import { RoleDashboard } from "@/components/dashboard/role-dashboard";

export default function PrincipalDashboardPage() {
  return (
    <RoleDashboard
      expectedRole="PRINCIPAL"
      title="Principal Executive Overview"
      subtitle="Monitor institution-wide project pipeline metrics, assign faculty mentors, and oversee approvals."
    />
  );
}
