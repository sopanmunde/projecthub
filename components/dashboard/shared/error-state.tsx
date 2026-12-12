"use client";

import type { ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title: string;
  description?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = "Retry",
}: ErrorStateProps) {
  return (
    <Alert variant="destructive" className="my-2">
      <AlertCircle className="size-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span>{description || "Unable to complete the request."}</span>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="mr-1.5 size-3.5" />
            {retryLabel}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

interface LoadingStateProps {
  children?: ReactNode;
  compact?: boolean;
  label?: string;
  className?: string;
}

export function LoadingState({
  children,
  compact = false,
  label = "Loading workspace...",
  className,
}: LoadingStateProps) {
  if (children) {
    return <div className={className}>{children}</div>;
  }

  if (compact) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground",
          className
        )}
      >
        <Spinner className="size-6 text-primary" />
        <p className="text-xs">{label}</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-6", className)} aria-busy="true">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Spinner className="size-4 text-primary" />
          <span>{label}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="gap-3 py-4">
            <CardHeader className="px-5">
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent className="space-y-2 px-5">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 py-5">
          <CardHeader className="px-5">
            <Skeleton className="h-5 w-44" />
          </CardHeader>
          <CardContent className="space-y-3 px-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-5 py-5">
          <CardHeader className="px-5">
            <Skeleton className="h-5 w-36" />
          </CardHeader>
          <CardContent className="space-y-3 px-5">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
