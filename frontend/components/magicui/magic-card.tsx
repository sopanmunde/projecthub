"use client";

import * as React from "react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function MagicCard({
  children,
  className,
  style,
  gradientColor = "rgba(245, 242, 236, 0.08)",
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  gradientColor?: string;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  return (
    <div
      style={style}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setPos(null)}
      className={cn("relative overflow-hidden", className)}
    >
      {pos && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px transition-opacity duration-150"
          style={{
            background: `radial-gradient(260px circle at ${pos.x}px ${pos.y}px, ${gradientColor}, transparent 75%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
