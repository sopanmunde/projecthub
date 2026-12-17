"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const METEOR_POSITIONS = [
  { top: "8%", left: "15%", delay: "0.2s", duration: "4.6s" },
  { top: "14%", left: "35%", delay: "1.1s", duration: "5.4s" },
  { top: "6%", left: "58%", delay: "0.6s", duration: "4.2s" },
  { top: "18%", left: "74%", delay: "1.8s", duration: "5.8s" },
  { top: "10%", left: "88%", delay: "0.4s", duration: "4.9s" },
  { top: "24%", left: "26%", delay: "2.3s", duration: "5.1s" },
  { top: "20%", left: "48%", delay: "1.5s", duration: "4.5s" },
  { top: "12%", left: "66%", delay: "2.8s", duration: "5.6s" },
];

export function Meteors({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      {METEOR_POSITIONS.map((m, idx) => (
        <span
          key={idx}
          style={{
            top: m.top,
            left: m.left,
            animationDelay: m.delay,
            animationDuration: m.duration,
          }}
          className="animate-magic-meteor absolute h-0.5 w-0.5 rounded-full bg-white/70 shadow-[0_0_0_1px_rgba(255,255,255,0.1)] before:absolute before:top-1/2 before:h-px before:w-12 before:-translate-y-1/2 before:bg-gradient-to-r before:from-white/60 before:to-transparent before:content-['']"
        />
      ))}
    </div>
  );
}
