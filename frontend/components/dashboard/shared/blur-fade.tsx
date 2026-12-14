"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  duration?: number;
}

export function BlurFade({ children, className, duration = 0.3 }: BlurFadeProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <div
      className={cn(
        "animate-in fade-in slide-in-from-bottom-4 duration-300",
        className
      )}
      style={{ animationDuration: `${duration}s` }}
    >
      {children}
    </div>
  );
}
