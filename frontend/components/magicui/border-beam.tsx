"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function BorderBeam({
  className,
  size = 180,
  duration = 10,
  colorFrom = "#f5f2ec",
  colorTo = "#8b857d",
}: {
  className?: string;
  size?: number;
  duration?: number;
  colorFrom?: string;
  colorTo?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]",
        className
      )}
    >
      <div
        style={
          {
            width: `${size}px`,
            height: `${size}px`,
            offsetPath: `rect(0 auto auto 0 round ${size}px)`,
            "--duration": `${duration}s`,
            background: `linear-gradient(to left, ${colorFrom}, ${colorTo}, transparent)`,
          } as React.CSSProperties
        }
        className="animate-magic-border-beam absolute aspect-square"
      />
    </div>
  );
}
