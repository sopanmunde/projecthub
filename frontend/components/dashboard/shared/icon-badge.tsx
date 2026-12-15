"use client";

import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

export type IconTone = "emerald" | "rose" | "blue" | "amber" | "violet";

const TONE_CLASSES: Record<IconTone, string> = {
  emerald: "bg-emerald-500/15 text-emerald-500",
  rose: "bg-rose-500/15 text-rose-500",
  blue: "bg-blue-500/15 text-blue-500",
  amber: "bg-amber-500/15 text-amber-500",
  violet: "bg-violet-500/15 text-violet-500",
};

export function SquircleIcon({
  icon: Icon,
  tone = "emerald",
  size = "md",
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  tone?: IconTone;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl",
        size === "sm" && "size-8",
        size === "md" && "size-10",
        size === "lg" && "size-11",
        TONE_CLASSES[tone],
        className
      )}
    >
      <Icon
        className={cn(
          size === "sm" && "size-4",
          size === "md" && "size-5",
          size === "lg" && "size-5"
        )}
      />
    </div>
  );
}
