"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function AnimatedBeam({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative h-1 w-full overflow-hidden rounded-full bg-white/10", className)}
    >
      <div className="animate-magic-shimmer h-full w-1/3 bg-gradient-to-r from-transparent via-emerald-400 to-sky-400 [background-size:200%_100%]" />
    </div>
  );
}
