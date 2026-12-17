"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function WordRotate({
  words,
  durationMs = 2400,
  className,
}: {
  words: string[];
  durationMs?: number;
  className?: string;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || words.length <= 1) return;

    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length);
    }, durationMs);
    return () => window.clearInterval(id);
  }, [words.length, durationMs]);

  return (
    <span
      key={words[index]}
      className={cn(
        "inline-block transition-all duration-300 animate-in fade-in-0 slide-in-from-bottom-2",
        className
      )}
    >
      {words[index]}
    </span>
  );
}
