"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface WireframeCardProps {
  title: string;
  subtitle?: string;
  metric?: string | number;
  highlighted?: boolean;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function WireframeCard({
  title,
  subtitle,
  metric,
  highlighted = false,
  action,
  children,
  className,
}: WireframeCardProps) {
  const hasMetric = metric !== undefined && metric !== null && metric !== "";
  const hasHeader = Boolean(title || subtitle || hasMetric || action);

  return (
    <Card
      className={cn(
        "gap-4 py-5 shadow-xs transition-colors duration-150",
        highlighted && "border-ring/40 bg-muted/40",
        className
      )}
    >
      {hasHeader && (
        <CardHeader className="px-5">
          {title && <CardTitle className="text-base leading-snug">{title}</CardTitle>}
          {subtitle && <CardDescription className="text-xs">{subtitle}</CardDescription>}
          {(hasMetric || action) && (
            <CardAction className="flex items-center gap-2">
              {hasMetric && (
                <Badge
                  variant={highlighted ? "outline" : "secondary"}
                  className="font-mono text-xs tabular-nums"
                >
                  {metric}
                </Badge>
              )}
              {action}
            </CardAction>
          )}
        </CardHeader>
      )}
      {children !== undefined && children !== null && (
        <CardContent className="space-y-3 px-5">{children}</CardContent>
      )}
    </Card>
  );
}
