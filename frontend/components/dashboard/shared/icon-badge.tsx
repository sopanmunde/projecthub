"use client";

import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

export type IconTone = "emerald" | "rose" | "blue" | "amber" | "violet";

const TONE_VARS: Record<IconTone, string> = {
  emerald: "var(--chart-1)",
  blue: "var(--chart-2)",
  violet: "var(--chart-3)",
  amber: "var(--chart-4)",
  rose: "var(--chart-5)",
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
  const toneColor = TONE_VARS[tone];

  return (
    <div
      style={{
        backgroundColor: `color-mix(in srgb, ${toneColor} 16%, transparent)`,
        color: toneColor,
      }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl transition-colors duration-200",
        size === "sm" && "size-8",
        size === "md" && "size-10",
        size === "lg" && "size-11",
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
