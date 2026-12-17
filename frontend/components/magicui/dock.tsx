"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface DockItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function Dock({
  items,
  className,
}: {
  items: DockItem[];
  className?: string;
}) {
  return (
    <nav
      aria-label="Quick navigation dock"
      className={cn(
        "fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-2xl border border-white/15 bg-black/80 px-3 py-2 shadow-lg backdrop-blur-md",
        className
      )}
    >
      <ul className="flex items-center gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                aria-label={item.label}
                title={item.label}
                className="group flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 transition-all duration-150 hover:-translate-y-1 hover:scale-110 hover:border-white/25 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Icon className="size-4" />
                <span className="sr-only">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
