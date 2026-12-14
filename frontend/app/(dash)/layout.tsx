import type { ReactNode } from "react";
import { DashboardLayout as DashboardShell } from "@/components/layout/dashboard-shell/dashboard-layout";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell>
      {children}
    </DashboardShell>
  );
}
