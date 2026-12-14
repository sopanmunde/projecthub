"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type InputMaskProps = Omit<React.ComponentProps<"input">, "onChange" | "value"> & {
  mask: string
  value?: string
  onValueChange?: (value: string) => void
  maskChar?: string
}

function applyMask(raw: string, mask: string, maskChar: string) {
  const digits = raw.replace(/\D/g, "")
  let out = ""
  let di = 0
  for (let i = 0; i < mask.length; i++) {
    const m = mask[i]
    if (m === maskChar) {
      if (di >= digits.length) break
      out += digits[di++]
    } else {
      if (di < digits.length || out.length > 0) out += m
    }
  }
  return out
}

function InputMask({ mask, value = "", onValueChange, maskChar = "9", className, ...props }: InputMaskProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onValueChange?.(applyMask(e.target.value, mask, maskChar))
  }
  return (
    <input
      data-slot="input-mask"
      value={value}
      onChange={handleChange}
      inputMode="numeric"
      className={cn(
        "border-input bg-transparent placeholder:text-muted-foreground flex h-9 w-full min-w-0 rounded-md border px-3 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { InputMask, applyMask }