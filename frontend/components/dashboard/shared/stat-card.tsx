"use client";

import type { ComponentType } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { SquircleIcon, type IconTone } from "@/components/dashboard/shared/icon-badge";
import { cn } from "@/lib/utils";

interface DashboardStatCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon?: ComponentType<{ className?: string }>;
  tone?: IconTone;
  trend?: { label?: string; value: number | string; positive: boolean };
  variant?: "default" | "primary" | "destructive" | "secondary" | "outline";
  className?: string;
}

export function DashboardStatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "emerald",
  trend,
  variant = "default",
  className,
}: DashboardStatCardProps) {
  return (
    <Card
      className={cn(
        "gap-3 py-4 shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-ring/40 hover:shadow-sm",
        variant === "primary" && "border-border bg-card",
        variant === "destructive" && "border-destructive/30 bg-destructive/[0.04]",
        className
      )}
    >
      <CardHeader className="px-5">
        <CardDescription className="text-xs font-medium uppercase tracking-wider">
          {title}
        </CardDescription>
        {Icon && (
          <CardAction>
            <SquircleIcon icon={Icon} tone={variant === "destructive" ? "rose" : tone} size="sm" />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-1.5 px-5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums">{value}</span>
          {trend && (
            <Badge
              variant={trend.positive ? "secondary" : "destructive"}
              className="gap-1 text-xs font-medium"
            >
              {trend.positive ? (
                <TrendingUp className="size-3" />
              ) : (
                <TrendingDown className="size-3" />
              )}
              {trend.value}
            </Badge>
          )}
        </div>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}
