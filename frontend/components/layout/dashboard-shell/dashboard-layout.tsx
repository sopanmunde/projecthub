"use client";

import * as React from "react";
import type { ReactNode } from "react";
import { DashboardSidebar } from "./dashboard-sidebar";
import { DashboardHeader } from "./dashboard-header";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { useThemeCustomizer } from "@/components/theme-customizer";
import { cn } from "@/lib/utils";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { settings } = useThemeCustomizer();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);

  React.useEffect(() => {
    if (settings.sidebarMode === "icon") {
      setSidebarOpen(false);
    } else if (settings.sidebarMode === "full") {
      setSidebarOpen(true);
    }
  }, [settings.sidebarMode]);

  return (
    <SidebarProvider
      open={sidebarOpen}
      onOpenChange={setSidebarOpen}
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 14)",
        } as React.CSSProperties
      }
    >
      <DashboardSidebar />
      <SidebarInset className="bg-transparent">
        <DashboardHeader />
        <div className="flex flex-1 flex-col">
          <div
            className={cn(
              "@container/main flex flex-1 flex-col gap-6 p-4 md:p-6",
              settings.contentLayout === "compact" ? "mx-auto w-full max-w-7xl" : "w-full"
            )}
          >
            {children}
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
