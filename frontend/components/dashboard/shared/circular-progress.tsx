"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

interface CircularProgressProps {
  value: number; // 0-100
  size?: number;
  thickness?: number;
  className?: string;
  label?: React.ReactNode;
  showLabel?: boolean;
}

export function AnimatedCircularProgress({
  value,
  size = 80,
  thickness = 8,
  className,
  label,
  showLabel = true,
}: CircularProgressProps) {
  const [animatedValue, setAnimatedValue] = useState(0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    let frame: number;
    const start = performance.now();
    const startValue = 0;
    const duration = 1000;

    function step(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      setAnimatedValue(startValue + (value - startValue) * progress);
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const currentOffset = circumference - (animatedValue / 100) * circumference;

  return (
    <div className={cn("relative", className)}>
      <svg
        width={size}
        height={size}
        className="transform -rotate-90"
        viewBox={`0 0 ${size} ${size}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--muted)"
          strokeWidth={thickness}
          fill="none"
          className="text-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--primary)"
          strokeWidth={thickness}
          fill="none"
          strokeLinecap="round"
          className="text-primary transition-all duration-1000 ease-out"
          style={{ strokeDashoffset: currentOffset, strokeDasharray: circumference }}
        />
      </svg>
      {showLabel && label && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {label}
        </div>
      )}
    </div>
  );
}
