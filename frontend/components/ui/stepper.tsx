"use client"

import * as React from "react"
import { CheckIcon } from "lucide-react"
import { cn } from "@/lib/utils"

type StepperProps = {
  steps: string[]
  descriptions?: string[]
  value?: number
  onValueChange?: (step: number) => void
  className?: string
}

function Stepper({
  steps,
  descriptions,
  value = 0,
  onValueChange,
  className,
}: StepperProps) {
  return (
    <ol data-slot="stepper" className={cn("flex flex-wrap items-center gap-3", className)}>
      {steps.map((step, index) => {
        const state = index < value ? "complete" : index === value ? "current" : "upcoming"
        const interactive = Boolean(onValueChange)
        return (
          <li key={`${step}-${index}`} className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!interactive}
              onClick={() => onValueChange?.(index)}
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition-colors",
                interactive ? "cursor-pointer hover:border-primary/80" : "cursor-default",
                state === "complete" && "border-primary bg-primary text-primary-foreground",
                state === "current" && "border-primary bg-primary/10 text-primary ring-2 ring-primary/20",
                state === "upcoming" && "border-muted-foreground/30 text-muted-foreground"
              )}
              aria-current={state === "current" ? "step" : undefined}
            >
              {state === "complete" ? <CheckIcon className="size-3.5" /> : index + 1}
            </button>
            <div className="flex flex-col">
              <span
                className={cn(
                  "text-sm leading-tight",
                  state === "current" && "font-medium text-foreground",
                  state === "complete" && "font-medium text-foreground",
                  state === "upcoming" && "text-muted-foreground"
                )}
              >
                {step}
              </span>
              {descriptions?.[index] && (
                <span className="text-xs leading-tight text-muted-foreground">
                  {descriptions[index]}
                </span>
              )}
            </div>
            {index < steps.length - 1 && (
              <span
                className={cn(
                  "mx-1 hidden h-px w-6 sm:inline-block",
                  index < value ? "bg-primary" : "bg-border"
                )}
                aria-hidden="true"
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

export { Stepper }
