"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function AnimatedGradientText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "animate-magic-gradient bg-gradient-to-r from-[#f5f2ec] via-emerald-300 to-sky-300 bg-clip-text text-transparent",
        className
      )}
    >
      {children}
    </span>
  );
}
