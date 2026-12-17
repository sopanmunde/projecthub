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

const FLAP_COLOR_MAP: Record<IconTone, string> = {
  rose: "bg-red-700 dark:bg-red-800",
  emerald: "bg-emerald-700 dark:bg-emerald-800",
  amber: "bg-orange-600 dark:bg-orange-700",
  blue: "bg-blue-700 dark:bg-blue-800",
  violet: "bg-blue-800 dark:bg-blue-900",
};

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
  const effectiveTone = variant === "destructive" ? "rose" : tone;

  return (
    <Card
      className={cn(
        "gap-2 overflow-hidden border-border bg-card pt-0 pb-4 shadow-xs transition-shadow duration-150 hover:shadow-sm",
        className
      )}
    >
      {/* Conical envelope-flap (lifafa) top accent (no colored outer border) */}
      <div
        aria-hidden="true"
        className={cn("h-4 w-full shrink-0", FLAP_COLOR_MAP[effectiveTone])}
        style={{ clipPath: "polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%)" }}
      />

      <CardHeader className="px-5 pt-1">
        <CardDescription className="text-xs font-medium uppercase tracking-wider">
          {title}
        </CardDescription>
        {Icon && (
          <CardAction>
            <SquircleIcon icon={Icon} tone={effectiveTone} size="sm" />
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
