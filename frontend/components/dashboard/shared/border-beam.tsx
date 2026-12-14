"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface BorderBeamProps {
  className?: string;
  children?: React.ReactNode;
}

export function BorderBeam({ className, children }: BorderBeamProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border",
        className
      )}
    >
      <div className="inset-0 border inherit p-[1px] rounded-[inherit] pointer-events-none" />
      <div
        className="absolute -inset-1 bg-gradient-to-r from-transparent via-current/40 to-transparent -skew-x-12 opacity-0 group-hover:opacity-100 transition-opacity duration-1000"
        aria-hidden="true"
      />
      {children}
    </div>
  );
}

interface ShineBorderProps {
  className?: string;
  children: React.ReactNode;
}

export function ShineBorder({ className, children }: ShineBorderProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border",
        className
      )}
    >
      <div className="inset-0 border inherit p-[1px] rounded-[inherit] pointer-events-none" />
      <div
        className="absolute inset-0 bg-gradient-to-tr from-transparent via-current/30 to-transparent -skew-y-12 animate-[shine_2s_linear-infinite] opacity-0 group-hover:opacity-100 transition-opacity duration-1000"
        aria-hidden="true"
      />
      <style>{`
        @keyframes shine {
          0% { transform: translateX(-100%) translateY(-100%) rotate(-45deg); }
          100% { transform: translateX(100%) translateY(100%) rotate(-45deg); }
        }
      `}</style>
      {children}
    </div>
  );
}
