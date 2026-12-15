"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { SquircleIcon, type IconTone } from "@/components/dashboard/shared/icon-badge";

export interface TableSummaryCardItem {
  title: string;
  value: string | number;
  subtitle: string;
  rightTop?: string;
  rightBottom?: string;
  tone: IconTone;
  icon: LucideIcon;
  trend: { value: number }[];
}

const STROKE_MAP: Record<IconTone, string> = {
  emerald: "var(--chart-1)",
  blue: "var(--chart-2)",
  violet: "var(--chart-3)",
  rose: "var(--chart-4)",
  amber: "#f59e0b",
};

const TEXT_MAP: Record<IconTone, string> = {
  emerald: "text-emerald-500",
  blue: "text-blue-500",
  violet: "text-violet-500",
  rose: "text-rose-500",
  amber: "text-amber-500",
};

export function TableSummaryCards({ items }: { items: TableSummaryCardItem[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {items.map((item) => {
        const stroke = STROKE_MAP[item.tone];
        const gradId = `summary-${item.tone}-${item.title.replace(/\s+/g, "-").toLowerCase()}`;
        return (
          <Card key={item.title} className="shadow-xs">
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <SquircleIcon icon={item.icon} tone={item.tone} size="sm" />
                  <span className="text-xs font-medium">{item.title}</span>
                </div>
                {item.rightTop && (
                  <span className="text-[11px] text-muted-foreground">{item.rightTop}</span>
                )}
              </div>

              <div className="flex items-baseline gap-2">
                <span className={`text-2xl font-bold tabular-nums ${TEXT_MAP[item.tone]}`}>
                  {item.value}
                </span>
              </div>

              <div className="h-10 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={item.trend}>
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={stroke} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={stroke} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="value" stroke={stroke} strokeWidth={1.75} fill={`url(#${gradId})`} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">{item.subtitle}</span>
                {item.rightBottom && (
                  <span className={`font-medium ${TEXT_MAP[item.tone]}`}>{item.rightBottom}</span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
