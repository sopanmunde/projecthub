"use client";

import type { ReactNode } from "react";
import type { RoleMenuConfig } from "@/lib/role-menus";

interface RolePageShellProps {
  config?: RoleMenuConfig;
  activeView?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export function RolePageShell({
  actions,
  children,
}: RolePageShellProps) {
  return (
    <div className="space-y-6">
      {actions ? (
        <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
          {actions}
        </div>
      ) : null}
      {children}
    </div>
  );
}
