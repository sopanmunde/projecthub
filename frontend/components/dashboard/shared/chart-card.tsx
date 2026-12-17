"use client";

import type { ReactNode } from "react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface ChartCardProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  loading?: boolean;
  className?: string;
}

export function ChartCard({
  title,
  description,
  action,
  children,
  loading = false,
  className,
}: ChartCardProps) {
  return (
    <Card className={cn("h-full gap-4 py-5 shadow-xs", className)}>
      <CardHeader className="px-5">
        <CardTitle className="text-base font-semibold leading-snug">{title}</CardTitle>
        {description && <CardDescription className="text-xs">{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="px-5">
        {loading ? (
          <div className="flex h-64 flex-col justify-end gap-3 rounded-lg border border-dashed p-4">
            <Skeleton className="h-6 w-1/3" />
            <div className="flex flex-1 items-end gap-2">
              <Skeleton className="h-2/5 flex-1" />
              <Skeleton className="h-3/4 flex-1" />
              <Skeleton className="h-1/2 flex-1" />
              <Skeleton className="h-5/6 flex-1" />
              <Skeleton className="h-2/3 flex-1" />
            </div>
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}
