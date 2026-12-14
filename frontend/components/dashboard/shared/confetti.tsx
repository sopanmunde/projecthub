"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface ConfettiProps {
  trigger: boolean;
  className?: string;
}

export function Confetti({ trigger, className }: ConfettiProps) {
  const [particles, setParticles] = React.useState<{ x: number; y: number; color: string; rotation: number }[]>([]);

  React.useEffect(() => {
    if (!trigger) return;
    const colors = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
    const newParticles: { x: number; y: number; color: string; rotation: number }[] = [];
    for (let i = 0; i < 60; i++) {
      newParticles.push({
        x: Math.random() * 100,
        y: Math.random() * 100,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
      });
    }
    setParticles(newParticles);
    const timer = setTimeout(() => setParticles([]), 2000);
    return () => clearTimeout(timer);
  }, [trigger]);

  if (particles.length === 0) return null;

  return (
    <div className={cn("fixed inset-0 z-50 pointer-events-none", className)}>
      {particles.map((p, i) => (
        <div
          key={i}
          className="absolute size-1.5 rounded-full"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            backgroundColor: p.color,
            animation: `confetti-fall-${i % 5} 1.5s ease-out forwards`,
          }}
        >
          <style>{`
            @keyframes confetti-fall-${i % 5} {
              0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
              100% { transform: translateY(110vh) rotate(${p.rotation}deg); opacity: 0; }
            }
          `}</style>
        </div>
      ))}
    </div>
  );
}
