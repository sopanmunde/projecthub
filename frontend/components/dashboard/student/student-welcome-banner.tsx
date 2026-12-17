"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EditCountdownBadge } from "@/components/dashboard/shared/edit-countdown-badge";
import type { GroupDto } from "@/lib/backend-client";

interface StudentWelcomeBannerProps {
  firstName?: string;
  nextStep?: string | null;
  primaryGroup?: GroupDto;
}

function StudentBannerBoy({ className }: { className?: string }) {
  return (
    <svg
      viewBox="32 24 156 176"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Shoulders & Shirt */}
      <path
        d="M36 200 C40 162, 62 146, 86 142 L134 142 C158 146, 180 162, 184 200 Z"
        className="fill-card stroke-foreground"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Left Sleeve Fold */}
      <path
        d="M54 176 L50 200"
        className="stroke-foreground"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Right Sleeve Fold & Pocket */}
      <path
        d="M166 176 L170 200"
        className="stroke-foreground"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M132 178 H156"
        className="stroke-foreground"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Tie */}
      <path
        d="M102 148 L118 148 L124 200 L96 200 Z"
        className="fill-foreground"
      />

      {/* Shirt Collar */}
      <path
        d="M84 138 L104 156 L110 146 L116 156 L136 138"
        className="fill-card stroke-foreground"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Neck & Chin Shadow */}
      <path
        d="M92 122 V142 C92 148, 128 148, 128 142 V122"
        className="fill-foreground/90"
      />

      {/* Ear */}
      <path
        d="M148 92 C158 90, 162 104, 152 112 C148 115, 145 113, 145 108"
        className="fill-card stroke-foreground"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M150 98 C153 99, 153 105, 149 107"
        className="stroke-foreground"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Face Contour */}
      <path
        d="M72 74 C70 106, 78 134, 110 134 C136 134, 148 116, 148 86 L148 70"
        className="fill-card stroke-foreground"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Hair (Pompadour + Curl) */}
      <path
        d="M68 78 C64 56, 70 32, 98 28 C126 24, 156 32, 158 58 C160 72, 154 84, 148 88 C144 76, 140 66, 128 62 C116 58, 102 64, 96 72 C90 66, 82 66, 78 74 Z"
        className="fill-foreground"
      />

      {/* Eyebrows */}
      <path
        d="M80 74 C84 71, 91 71, 95 73"
        className="stroke-foreground"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M110 73 C114 71, 122 71, 126 74"
        className="stroke-foreground"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Eyes */}
      <ellipse cx="88" cy="87" rx="3.4" ry="4.4" className="fill-foreground" />
      <ellipse cx="117" cy="87" rx="3.4" ry="4.4" className="fill-foreground" />

      {/* Glasses */}
      <rect
        x="73"
        y="78"
        width="28"
        height="21"
        rx="5"
        className="fill-transparent stroke-foreground"
        strokeWidth="2.8"
      />
      <rect
        x="106"
        y="78"
        width="29"
        height="21"
        rx="5"
        className="fill-transparent stroke-foreground"
        strokeWidth="2.8"
      />
      <path
        d="M101 87 H106 M135 86 L148 84"
        className="stroke-foreground"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Nose & Smile */}
      <path
        d="M98 92 C95 100, 95 104, 101 105"
        className="stroke-foreground"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M98 116 C103 120, 111 119, 115 115"
        className="stroke-foreground"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StudentWelcomeBanner({
  firstName,
  nextStep,
  primaryGroup,
}: StudentWelcomeBannerProps) {
  return (
    <Card className="group relative gap-0 overflow-hidden border-border/80 bg-card py-0 shadow-xs">
      {/* Subtle ambient grid accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(var(--primary)/0.08),transparent_55%)]"
      />

      <CardContent className="relative flex flex-col justify-between gap-3 px-5 py-0 sm:px-6 lg:flex-row lg:items-stretch">
        {/* Left Greeting & Status Column */}
        <div className="flex flex-1 flex-col justify-center space-y-1.5 py-3">
          {primaryGroup && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono text-[11px]">
                {primaryGroup.name} · {primaryGroup.status.replaceAll("_", " ")}
              </Badge>
              <EditCountdownBadge
                editDeadline={primaryGroup.edit_deadline}
                status={primaryGroup.status}
              />
            </div>
          )}

          <div className="space-y-0.5">
            <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
              Welcome back{firstName ? `, ${firstName}` : ""}
            </h2>
            <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
              {nextStep ?? "Complete milestones & submit deliverables on schedule."}
            </p>
          </div>
        </div>

        {/* Right Side: Boy Head at Top + 2 Buttons at Bottom */}
        <div className="relative flex shrink-0 flex-col items-center justify-between self-stretch pb-2 lg:items-end">
          <div className="relative flex items-start justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-2 size-24 rounded-full bg-primary/10 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
            />
            <StudentBannerBoy className="relative z-10 h-20 w-20 transition-transform duration-300 ease-out group-hover:scale-[1.03] sm:h-24 sm:w-24" />
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 lg:justify-end">
            <Button asChild size="sm">
              <Link href="/appform">
                <Plus className="mr-1.5 size-4" />
                Registration Wizard
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/student?view=public-projects">
                Public Projects
                <ArrowUpRight className="ml-1.5 size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
