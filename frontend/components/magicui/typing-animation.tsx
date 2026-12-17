"use client";

import * as React from "react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function TypingAnimation({
  text,
  speedMs = 28,
  className,
}: {
  text: string;
  speedMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      el.textContent = text;
      return;
    }

    let idx = 0;
    el.textContent = "";
    const id = window.setInterval(() => {
      idx += 1;
      el.textContent = text.slice(0, idx);
      if (idx >= text.length) {
        window.clearInterval(id);
      }
    }, speedMs);
    return () => window.clearInterval(id);
  }, [text, speedMs]);

  return (
    <span ref={ref} className={cn("inline", className)}>
      {text}
    </span>
  );
}
