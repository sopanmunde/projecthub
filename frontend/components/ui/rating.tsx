"use client"

import * as React from "react"
import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

type RatingProps = {
  value?: number
  max?: number
  onValueChange?: (value: number) => void
  className?: string
  disabled?: boolean
}

function Rating({ value = 0, max = 5, onValueChange, className, disabled }: RatingProps) {
  return (
    <div data-slot="rating" className={cn("flex items-center gap-1", className)}>
      {Array.from({ length: max }).map((_, i) => {
        const filled = i < value
        return (
          <button
            key={i}
            type="button"
            disabled={disabled}
            onClick={() => onValueChange?.(i + 1)}
            className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
            aria-label={`Rate ${i + 1} out of ${max}`}
          >
            <Star className={cn("size-5", filled && "fill-primary text-primary")} />
          </button>
        )
      })}
    </div>
  )
}

export { Rating }