"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

type ColorPickerProps = Omit<React.ComponentProps<"input">, "type" | "value" | "onChange"> & {
  value?: string
  onValueChange?: (value: string) => void
  showInput?: boolean
}

function ColorPicker({ value = "#000000", onValueChange, showInput = true, className, ...props }: ColorPickerProps) {
  return (
    <div data-slot="color-picker" className={cn("flex items-center gap-2", className)}>
      <input
        type="color"
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        className="border-input bg-transparent h-9 w-12 cursor-pointer rounded-md border p-1"
        aria-label="Pick color"
        {...props}
      />
      {showInput && (
        <input
          type="text"
          value={value}
          onChange={(e) => onValueChange?.(e.target.value)}
          className="border-input bg-transparent h-9 w-full min-w-0 rounded-md border px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
          aria-label="Color value"
        />
      )}
    </div>
  )
}

export { ColorPicker }