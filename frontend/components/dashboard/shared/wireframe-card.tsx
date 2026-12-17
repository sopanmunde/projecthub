"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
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
  action,
  children,
  className,
}: WireframeCardProps) {
  const hasMetric = metric !== undefined && metric !== null && metric !== "";
  const hasHeader = Boolean(title || subtitle || hasMetric || action);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {hasHeader && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {title && (
              <h3 className="text-base font-semibold tracking-tight leading-snug">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          {(hasMetric || action) && (
            <div className="flex items-center gap-2">
              {hasMetric && (
                <Badge
                  variant="secondary"
                  className="font-mono text-xs tabular-nums"
                >
                  {metric}
                </Badge>
              )}
              {action}
            </div>
          )}
        </div>
      )}
      {children !== undefined && children !== null && (
        <Card className="flex-1 gap-4 py-5 shadow-xs transition-colors duration-150">
          <CardContent className="flex-1 space-y-3 px-5">{children}</CardContent>
        </Card>
      )}
    </div>
  );
}
