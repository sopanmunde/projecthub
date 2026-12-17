"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function SparklesText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex items-center gap-1.5", className)}>
      <Sparkles
        aria-hidden="true"
        className="size-5 shrink-0 text-emerald-400 motion-safe:animate-pulse"
      />
      <span>{children}</span>
      <Sparkles
        aria-hidden="true"
        className="size-4 shrink-0 text-sky-400 motion-safe:animate-pulse"
      />
    </span>
  );
}
