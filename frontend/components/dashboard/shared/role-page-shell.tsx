"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Spinner } from "@/components/ui/spinner";
import { TypographyH3, TypographyMuted } from "@/components/ui/typography";
import type { RoleMenuConfig } from "@/lib/role-menus";

interface RolePageShellProps {
  config: RoleMenuConfig;
  activeView: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export function RolePageShell({
  config,
  activeView,
  refreshing = false,
  onRefresh,
  actions,
  children,
}: RolePageShellProps) {
  const activeItem =
    config.items.find((i) => i.view === activeView) ?? config.items[0];
  const isDashboard = activeView === "dashboard" || !activeView;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={config.basePath}>{config.roleTitle}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{activeItem.label}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <TypographyH3 className="text-2xl font-bold">
            {config.roleTitle} — {activeItem.label}
          </TypographyH3>
          <TypographyMuted>{config.subtitle}</TypographyMuted>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {actions}
          {(!isDashboard || onRefresh) && (
            <ButtonGroup>
              {!isDashboard && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={config.basePath}>
                    <ArrowLeft className="size-3.5" />
                    Overview
                  </Link>
                </Button>
              )}
              {onRefresh && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRefresh}
                  disabled={refreshing}
                >
                  {refreshing ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <RefreshCw className="size-3.5" />
                  )}
                  Refresh
                </Button>
              )}
            </ButtonGroup>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}
