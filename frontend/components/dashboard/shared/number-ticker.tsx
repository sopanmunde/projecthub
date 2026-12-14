"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface NumberTickerProps {
  value: number | string;
  format?: (value: number | string) => string;
  className?: string;
  duration?: number;
}

export function NumberTicker({
  value,
  format,
  className,
  duration = 1,
}: NumberTickerProps) {
  const [displayValue, setDisplayValue] = React.useState<number | string>(0);
  const rafRef = React.useRef<number | null>(null);
  const startTimeRef = React.useRef<number>(0);
  const startValueRef = React.useRef<number>(0);
  const targetValueRef = React.useRef<number>(0);

  React.useEffect(() => {
    const numericValue = typeof value === "number" ? value : parseFloat(String(value));
    if (isNaN(numericValue)) {
      setDisplayValue(value);
      return;
    }

    const current = typeof displayValue === "number" ? displayValue : 0;
    startValueRef.current = current;
    targetValueRef.current = numericValue;
    startTimeRef.current = performance.now();

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    function step(now: number) {
      const elapsed = now - startTimeRef.current;
      const progress = Math.min(elapsed / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const currentVal = startValueRef.current + (targetValueRef.current - startValueRef.current) * eased;
      setDisplayValue(Math.floor(currentVal));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setDisplayValue(numericValue);
        rafRef.current = null;
      }
    }

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration, displayValue]);

  const formatted = format ? format(displayValue) : String(displayValue);

  return (
    <span className={cn("tabular-nums font-bold", className)}>{formatted}</span>
  );
}
