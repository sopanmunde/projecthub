"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function OrbitingCircles({
  className,
  children,
  reverse = false,
  duration = 20,
  radius = 120,
  path = true,
  iconSize = 36,
}: {
  className?: string;
  children: React.ReactNode;
  reverse?: boolean;
  duration?: number;
  radius?: number;
  path?: boolean;
  iconSize?: number;
}) {
  const items = React.Children.toArray(children);

  return (
    <>
      {path && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <circle
            className="stroke-white/10"
            cx="50%"
            cy="50%"
            r={radius}
            fill="none"
            strokeWidth={1}
          />
        </svg>
      )}
      {items.map((child, idx) => {
        const angle = (360 / items.length) * idx;
        return (
          <div
            key={idx}
            style={
              {
                "--duration": duration,
                "--radius": radius,
                "--angle": angle,
                width: `${iconSize}px`,
                height: `${iconSize}px`,
                animationDirection: reverse ? "reverse" : "normal",
              } as React.CSSProperties
            }
            className={cn(
              "animate-magic-orbit absolute flex items-center justify-center rounded-full border border-white/15 bg-black/80 shadow-sm",
              className
            )}
          >
            {child}
          </div>
        );
      })}
    </>
  );
}
